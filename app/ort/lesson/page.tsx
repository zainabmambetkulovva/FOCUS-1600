"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Box, CheckCircle2, ClipboardCheck, Lightbulb, XCircle } from "lucide-react";
import { Button, Card, Pill, cn } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Rich } from "@/components/edu/Rich";
import { Notice, useLang, useProfile } from "@/components/ort/common";
import { loadLesson, logLessonPractice, tr, type OrtLessonFull } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";
import { sceneById } from "@/lib/lab/scenes";
import type { LessonBody, PracticeItem, UiLang, Visual } from "@/lib/ort/types";

export default function Page() {
  return (
    <Suspense>
      <LessonPage />
    </Suspense>
  );
}

function LessonPage() {
  const id = useSearchParams().get("id") ?? "";
  const lang = useLang();
  const profile = useProfile();
  const [lesson, setLesson] = useState<OrtLessonFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadLesson(id).then(setLesson, (e: Error) => setError(e.message));
  }, [id]);

  if (error) return <div><BackHeader title={t(lang, "lesson")} href="/ort" /><div className="px-4 mt-4"><Notice tone="warn">{error}</Notice></div></div>;
  if (!lesson) return <div><BackHeader title={t(lang, "lesson")} href="/ort" /><div className="px-5 mt-4 text-muted">{t(lang, "loading")}</div></div>;

  const want: UiLang = profile?.explainLang ?? lang;
  const bodyLang: UiLang = lesson.body[want] ? want : want === "ru" ? "ky" : "ru";
  const body = lesson.body[bodyLang]!;
  const L = bodyLang; // подписи частей урока — на языке текста урока

  return (
    <div className="pb-10">
      <BackHeader title={tr(L, lesson)} sub={t(L, "lesson")} href={`/ort/topic?id=${lesson.topicId}`} />
      <div className="px-4 mt-3 grid grid-cols-1 gap-3">
        <div className="flex gap-2 flex-wrap">
          <Pill color="#8B5CF6">{lesson.minutes} {t(L, "min")}</Pill>
          {lesson.starter && <Pill color="#F59E0B">{t(L, "starter")}</Pill>}
        </div>
        {bodyLang !== want && <Notice tone="warn">{t(want, "explainFallback")}</Notice>}
        {lesson.starter && <Notice>{L === "ky" ? "Бул FOCUS 1600дүн баштапкы сабагы. Мугалим аны админ-панелде толуктап же алмаштыра алат." : "Это начальный урок FOCUS 1600. Преподаватель может дополнить или заменить его в админ-панели."}</Notice>}
        <LessonBodyView body={body} lang={L} topicId={lesson.topicId} lessonId={lesson.id} />
      </div>
    </div>
  );
}

function Part({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-2.5">
        <span className="h-6 w-6 rounded-full bg-accent-soft text-accent text-[12px] font-bold flex items-center justify-center">{n}</span>
        <h2 className="text-[16px] font-bold">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

function LessonBodyView({ body, lang, topicId, lessonId }: { body: LessonBody; lang: UiLang; topicId: string; lessonId: string }) {
  let n = 0;
  const next = () => ++n;
  return (
    <>
      <Part n={next()} title={t(lang, "goal")}>
        <Rich as="p" className="text-[15px]" text={body.goal} />
      </Part>
      <Part n={next()} title={t(lang, "theory")}>
        <div className="grid gap-3 text-[15px] leading-relaxed">
          {body.theory.split(/\n{2,}/).map((p, i) => (
            <Rich key={i} as="p" text={p} />
          ))}
        </div>
      </Part>
      {!!body.concepts.length && (
        <Part n={next()} title={t(lang, "concepts")}>
          <dl className="grid gap-2.5">
            {body.concepts.map((c, i) => (
              <div key={i}>
                <dt className="font-semibold text-[15px]"><Rich text={c.term} /></dt>
                <dd className="text-[14px] text-muted"><Rich text={c.def} /></dd>
              </div>
            ))}
          </dl>
        </Part>
      )}
      {!!body.rules.length && (
        <Part n={next()} title={t(lang, "rules")}>
          <div className="grid gap-2.5">
            {body.rules.map((r, i) => (
              <div key={i} className="rounded-2xl bg-card-2 p-3">
                <div className="font-semibold text-[14px]"><Rich text={r.title} /></div>
                <Rich as="div" className="text-[15px] mt-1" text={r.text} />
              </div>
            ))}
          </div>
        </Part>
      )}
      {!!body.visuals.length && (
        <Part n={next()} title={t(lang, "visuals")}>
          <div className="grid gap-4">
            {body.visuals.map((v, i) => (
              <VisualView key={i} v={v} lang={lang} />
            ))}
          </div>
        </Part>
      )}
      <Part n={next()} title={t(lang, "examples")}>
        <div className="grid gap-3">
          {body.examples.map((e, i) => (
            <div key={i} className="rounded-2xl bg-card-2 p-3">
              <Rich as="div" className="font-semibold text-[15px]" text={e.problem} />
              <ol className="list-decimal pl-5 mt-2 grid gap-1 text-[14px]">
                {e.steps.map((s, j) => (
                  <li key={j}><Rich text={s} /></li>
                ))}
              </ol>
              <div className="mt-2 text-[14px]"><span className="text-muted">{t(lang, "answer")}: </span><Rich className="font-semibold" text={e.answer} /></div>
            </div>
          ))}
        </div>
      </Part>
      <Part n={next()} title={t(lang, "practice")}>
        <div className="grid gap-3">
          {body.practice.map((p, i) => (
            <PracticeView key={i} item={p} lang={lang} onAnswer={(correct, hintUsed, attempt) => void logLessonPractice({ topicId, lessonId, itemId: `${lessonId}:${lang}:${i}`, correct, difficulty: p.difficulty, hintUsed, attempt })} />
          ))}
        </div>
      </Part>
      <Part n={next()} title={t(lang, "miniTest")}>
        <p className="text-[14px] text-muted mb-3">{lang === "ky" ? "Тема боюнча кыска тест серверде текшерилет жана өздөштүрүү деңгээлине таасир этет." : "Короткий тест по теме проверяется на сервере и влияет на уровень освоения."}</p>
        <Link href={`/ort/test?id=topic-${topicId}`}><Button variant="primary" className="w-full"><ClipboardCheck size={18} /> {t(lang, "topicTest")}</Button></Link>
      </Part>
      {!!body.mistakes.length && (
        <Part n={next()} title={t(lang, "mistakes")}>
          <div className="grid gap-2.5">
            {body.mistakes.map((m, i) => (
              <div key={i} className="text-[14px]">
                <div className="flex gap-2"><XCircle size={16} className="text-danger shrink-0 mt-0.5" /><Rich text={m.mistake} /></div>
                <div className="flex gap-2 mt-1"><CheckCircle2 size={16} className="text-success shrink-0 mt-0.5" /><Rich text={m.fix} /></div>
              </div>
            ))}
          </div>
        </Part>
      )}
      <Part n={next()} title={t(lang, "summary")}>
        <ul className="grid gap-1.5 text-[15px] list-disc pl-5">
          {body.summary.map((s, i) => (
            <li key={i}><Rich text={s} /></li>
          ))}
        </ul>
      </Part>
    </>
  );
}

function VisualView({ v, lang }: { v: Visual; lang: UiLang }) {
  if (v.type === "table")
    return (
      <div>
        {v.title && <div className="font-semibold text-[14px] mb-2">{v.title}</div>}
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-[13px] border-collapse">
            <thead>
              <tr>{v.headers.map((h, i) => <th key={i} className="text-left font-semibold p-2 bg-card-2 first:rounded-l-xl last:rounded-r-xl"><Rich text={h} /></th>)}</tr>
            </thead>
            <tbody>
              {v.rows.map((r, i) => (
                <tr key={i} className="border-b border-[var(--line)] last:border-0">{r.map((c, j) => <td key={j} className="p-2 align-top"><Rich text={c} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  if (v.type === "steps")
    return (
      <div>
        {v.title && <div className="font-semibold text-[14px] mb-2">{v.title}</div>}
        <div className="grid gap-2">
          {v.items.map((s, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="h-6 w-6 rounded-lg bg-accent text-white text-[12px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
              <Rich className="text-[14px]" text={s} />
            </div>
          ))}
        </div>
      </div>
    );
  if (v.type === "image")
    return (
      <figure>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/ort/asset?id=${encodeURIComponent(v.assetId)}`} alt={v.caption} className="rounded-2xl w-full" loading="lazy" />
        {v.caption && <figcaption className="text-[12px] text-muted mt-1">{v.caption}</figcaption>}
      </figure>
    );
  if (v.type === "scene3d") {
    const sc = sceneById(v.sceneId);
    if (!sc) return null;
    const ky = lang === "ky";
    return (
      <Link href={`/lab?scene=${sc.id}`} className="block rounded-2xl bg-accent-soft p-4">
        <div className="text-[12px] font-semibold text-accent uppercase tracking-[0.06em] flex items-center gap-1.5"><Box size={14} /> {ky ? "3D-көрүнүш" : "3D-сцена"}</div>
        <div className="font-bold text-[16px] mt-1">{ky ? sc.titleKy : sc.titleRu}</div>
        <div className="text-[13px] text-muted mt-0.5">{v.caption || (ky ? sc.descKy : sc.descRu)}</div>
        <div className="text-[14px] font-semibold text-accent mt-2">{ky ? "Ачуу →" : "Открыть →"}</div>
      </Link>
    );
  }
  const max = Math.max(...v.items.map((i) => i.value), 1);
  return (
    <div>
      {v.title && <div className="font-semibold text-[14px] mb-2">{v.title}</div>}
      <div className="grid gap-1.5">
        {v.items.map((it, i) => (
          <div key={i} className="flex items-center gap-2 text-[13px]">
            <span className="w-24 truncate text-muted">{it.label}</span>
            <div className="flex-1 h-4 rounded-full bg-card-2 overflow-hidden"><div className="h-full bg-accent rounded-full" style={{ width: `${(it.value / max) * 100}%` }} /></div>
            <span className="tabular-nums w-14 text-right">{it.value}{v.unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PracticeView({ item, lang, onAnswer }: { item: PracticeItem; lang: UiLang; onAnswer: (correct: boolean, hint: boolean, attempt: number) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  const [attempt, setAttempt] = useState(1);
  const ok = checked && chosen === item.correct;
  return (
    <div className="rounded-2xl bg-card-2 p-3">
      <Rich as="div" className="text-[15px] font-medium" text={item.q} />
      <div className="grid gap-2 mt-3">
        {item.options.map((o, i) => (
          <button
            key={i}
            disabled={checked}
            onClick={() => setChosen(i)}
            className={cn(
              "text-left rounded-xl px-3 py-2.5 text-[14px] hairline transition-colors",
              chosen === i ? "bg-accent-soft border-accent/50" : "bg-card",
              checked && i === item.correct && "bg-success/15 border-success/50",
              checked && chosen === i && i !== item.correct && "bg-danger/15 border-danger/50",
            )}
          >
            <span className="font-semibold mr-2 text-muted">{String.fromCharCode(1040 + i)}</span>
            <Rich text={o} />
          </button>
        ))}
      </div>
      {hint && item.hint && <div className="mt-2 text-[13px] text-accent flex gap-1.5"><Lightbulb size={15} className="shrink-0 mt-0.5" /><Rich text={item.hint} /></div>}
      {checked && (
        <div className={cn("mt-3 text-[14px]", ok ? "text-success" : "text-danger")}>
          <div className="font-semibold">{ok ? t(lang, "right") : t(lang, "wrong")}</div>
          <Rich as="div" className="text-fg mt-1" text={item.explanation} />
        </div>
      )}
      <div className="flex gap-2 mt-3">
        {!checked ? (
          <>
            <Button size="sm" variant="primary" disabled={chosen === null} onClick={() => { setChecked(true); onAnswer(chosen === item.correct, hint, attempt); }}>{t(lang, "check")}</Button>
            {item.hint && !hint && <Button size="sm" variant="ghost" onClick={() => setHint(true)}>{t(lang, "hint")}</Button>}
          </>
        ) : (
          !ok && <Button size="sm" onClick={() => { setChecked(false); setChosen(null); setAttempt((a) => a + 1); }}>{t(lang, "tryAgain")}</Button>
        )}
      </div>
    </div>
  );
}
