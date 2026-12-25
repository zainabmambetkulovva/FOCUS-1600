"use client";
/**
 * Урок из 14 разделов: цель, повторение, объяснение (RU + кыргызча), правила, примеры, слова, диалог, чтение,
 * практика, конспект, мини-тест, итоги, домашнее задание, мои ошибки. Время урока учитывается, пока вкладка активна.
 */
import { Lori } from "@/components/Lori";
import { SubjectIcon } from "@/components/Icon3D";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronLeft, ChevronRight, ClipboardCheck, FastForward, NotebookPen, Volume2 } from "lucide-react";
import { Button, Card, Pill, Segmented, Toggle, cn } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { addLessonTime, getLearningSettings, logPractice, markLessonSection, setLessonHomework, setLessonNotes, updateLearningSettings } from "@/lib/client/edu";
import { allLessons, exerciseId, getSubject, quizAssessmentId } from "@/lib/edu/catalog";
import { checkAnswer, type CheckResult, type UserAnswer } from "@/lib/edu/grade";
import { SECTION_RU, type LessonSection } from "@/lib/edu/progress";
import type { Lang, LessonRef } from "@/lib/edu/types";
import { speak } from "@/lib/client/speech";
import { ExerciseView } from "./ExerciseView";
import { Rich } from "./Rich";
import { SpeakButton } from "./bits";
import { ChatGPTButton } from "./ChatGPTButton";
import { formatDateShort } from "@/lib/time";

const SUBJECT_LANG: Record<string, Lang | undefined> = { english: "en", turkish: "tr", chinese: "zh" };

export function LessonPlayer({ lessonRef }: { lessonRef: LessonRef }) {
  const l = lessonRef.lesson;
  const subject = getSubject(lessonRef.subject)!;
  const lang = SUBJECT_LANG[lessonRef.subject];
  const [rate, setRate] = useState(0.9);
  const [explainLang, setExplainLang] = useState<"ru" | "ky">("ru");
  const [showPy, setShowPy] = useState(true);

  useEffect(() => {
    getLearningSettings().then((s) => {
      setRate(s.ttsRate);
      setExplainLang(s.explainLang);
      setShowPy(s.showPinyin);
    });
  }, []);

  const progress = useLiveQuery(async () => {
    const rows = live(await db().lessonProgress.where("lessonId").equals(l.id).toArray());
    return rows[0] ?? null;
  }, [l.id]);
  const errors = useLiveQuery(async () => live(await db().errorJournal.where("subject").equals(lessonRef.subject).toArray()).filter((e) => e.lessonId === l.id), [l.id]);

  // Учёт времени: только пока страница видима.
  const startRef = useRef<number | null>(null);
  useEffect(() => {
    const begin = () => {
      if (document.visibilityState === "visible" && startRef.current === null) startRef.current = Date.now();
    };
    const flush = () => {
      if (startRef.current !== null) {
        const sec = (Date.now() - startRef.current) / 1000;
        startRef.current = null;
        void addLessonTime(l.id, sec);
      }
    };
    const onVis = () => (document.visibilityState === "visible" ? begin() : flush());
    begin();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [l.id]);

  const sections = useMemo(() => {
    const s: LessonSection[] = ["goal"];
    if (l.review.length) s.push("review");
    s.push("explain", "rules", "examples");
    if (l.words?.length) s.push("words");
    if (l.dialogue?.length) s.push("dialogue");
    if (l.reading) s.push("reading");
    if (l.practice.length) s.push("practice");
    s.push("notebook", "quiz", "summary", "homework", "mistakes");
    return s;
  }, [l]);

  const seen = new Set(progress?.sections ?? []);
  const lessons = allLessons(lessonRef.subject);
  const prev = lessons[lessonRef.index - 1];
  const next = lessons[lessonRef.index + 1];
  const passed = progress?.status === "passed";
  const quizId = quizAssessmentId(l.id);

  return (
    <div className="pb-10">
      <header className="safe-top px-4 pt-3 flex items-center gap-3 sticky top-0 z-20 glass pb-2">
        <Link href={`/study/${lessonRef.subject}`} className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-muted truncate">
            <SubjectIcon icon={subject.icon} size={18} className="mr-1 align-middle" /> {lessonRef.level} · {lessonRef.moduleTitle} · нед. {l.week}
          </div>
          <div className="text-[16px] font-bold truncate">{l.title}</div>
        </div>
        {passed && (
          <div className="flex items-center gap-2 shrink-0">
            <Lori mood="cheer" size={40} bodyOnly />
            <Pill color="#34D399">
              <Check size={12} /> {progress?.bestScore ?? ""}%
            </Pill>
          </div>
        )}
      </header>

      <div className="px-4 mt-2 flex gap-1 overflow-x-auto no-scrollbar">
        {sections.map((s) => (
          <a key={s} href={`#sec-${s}`} className={cn("shrink-0 h-7 px-2.5 rounded-full text-[11px] font-semibold flex items-center gap-1 hairline", seen.has(s) ? "bg-success/15 text-success" : "bg-card text-muted")}>
            {seen.has(s) && <Check size={11} />}
            {SECTION_RU[s]}
          </a>
        ))}
      </div>

      {l.kind === "assessment" ? (
        <div className="px-4 mt-4">
          <Card className="p-5">
            <div className="flex items-center gap-2 font-bold text-[18px]">
              <ClipboardCheck size={20} className="text-[#F59E0B]" /> {l.title}
            </div>
            <Rich as="p" text={l.goal} className="text-[14px] text-muted mt-2" />
            {l.explain.map((t, i) => (
              <Rich key={i} as="p" text={t} className="text-[14px] mt-2" />
            ))}
            <Link href={`/study/exam?id=${encodeURIComponent(quizId)}`} className="block mt-4">
              <Button variant="primary" size="lg" className="w-full">
                Начать контрольную ({l.quiz.length} заданий)
              </Button>
            </Link>
          </Card>
        </div>
      ) : (
        !passed && (
          <div className="px-4 mt-3">
            <Link href={`/study/exam?id=${encodeURIComponent(quizId)}&testout=1`} className="flex items-center gap-2 text-[13px] text-muted">
              <FastForward size={14} /> Уже знаю тему — сдать мини-тест экстерном (≥ 80%)
            </Link>
          </div>
        )
      )}

      <div className="px-4 grid grid-cols-1 gap-3 mt-3">
        <Section id="goal" lessonId={l.id}>
          <Rich as="p" text={l.goal} className="text-[15px]" />
          <div className="text-[12px] text-muted mt-2">≈ {l.minutes ?? 40} мин · навыки: {l.skills.join(", ")}</div>
        </Section>

        {l.review.length > 0 && (
          <Section id="review" lessonId={l.id}>
            <ul className="grid gap-1">
              {l.review.map((r, i) => (
                <li key={i} className="text-[14px] flex gap-2">
                  <span className="text-accent">↺</span>
                  <Rich text={r} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        <Section
          id="explain"
          lessonId={l.id}
          right={
            l.ky?.length ? (
              <Segmented
                value={explainLang}
                onChange={(v) => {
                  setExplainLang(v);
                  void updateLearningSettings({ explainLang: v });
                }}
                className="w-[150px]"
                options={[
                  { value: "ru", label: "RU" },
                  { value: "ky", label: "KY" },
                ]}
              />
            ) : undefined
          }
        >
          {explainLang === "ky" && l.ky?.length ? (
            <div className="grid gap-2">
              <div className="text-[11px] text-faint">Кыргызча кыскача түшүндүрмө. Толук түшүндүрмө — орусча.</div>
              {l.ky.map((t, i) => (
                <Rich key={i} as="p" text={t} className="text-[15px] leading-relaxed" />
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5">
              {l.explain.map((t, i) => (
                <Rich key={i} as="p" text={t} className="text-[15px] leading-relaxed" />
              ))}
            </div>
          )}
        </Section>

        <Section id="rules" lessonId={l.id}>
          <div className="grid gap-2">
            {l.rules.map((r, i) => (
              <div key={i} className="rounded-2xl bg-card-2 hairline p-3">
                <div className="text-[13px] font-semibold text-accent">{r.t}</div>
                <Rich as="div" text={r.d} className="text-[15px] mt-0.5" />
              </div>
            ))}
          </div>
        </Section>

        <Section id="examples" lessonId={l.id}>
          <div className="grid gap-2">
            {l.examples.map((e, i) => (
              <div key={i} className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <Rich as="div" text={e.s} className="text-[15px] font-medium" />
                  {e.py && showPy && <div className="text-[12px] text-accent">{e.py}</div>}
                  <Rich as="div" text={e.t} className="text-[13px] text-muted" />
                  {e.n && <Rich as="div" text={e.n} className="text-[12px] text-faint" />}
                </div>
                {lang && <SpeakButton text={e.s} lang={lang} rate={rate} label="" />}
              </div>
            ))}
          </div>
        </Section>

        {l.words?.length ? (
          <Section id="words" lessonId={l.id} right={lang === "zh" ? <Toggle checked={showPy} onChange={(v) => { setShowPy(v); void updateLearningSettings({ showPinyin: v }); }} label="Pinyin" /> : undefined}>
            <div className="divide-y divide-[var(--line)]">
              {l.words.map((w, i) => (
                <div key={i} className="py-2.5 flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="text-[16px] font-semibold">
                      {w.w} {w.py && showPy && <span className="text-[13px] text-accent font-normal">{w.py}</span>}
                    </div>
                    <div className="text-[13px] text-muted">
                      {w.ru}
                      {w.ky && <span className="text-faint"> · кырг.: {w.ky}</span>}
                    </div>
                    {w.ex && (
                      <div className="text-[13px] mt-0.5">
                        <span className="italic">{w.ex}</span>
                        {w.exPy && showPy && <div className="text-[11px] text-accent">{w.exPy}</div>}
                        {w.exRu && <div className="text-faint text-[12px]">{w.exRu}</div>}
                      </div>
                    )}
                  </div>
                  {lang && <SpeakButton text={w.w} lang={lang} rate={rate} label="" />}
                </div>
              ))}
            </div>
            <div className="text-[11px] text-faint mt-2">Слова урока добавятся в словарь после зачёта мини-теста.</div>
          </Section>
        ) : null}

        {l.dialogue?.length ? (
          <Section
            id="dialogue"
            lessonId={l.id}
            right={
              lang ? (
                <button
                  className="text-[12px] font-semibold text-accent inline-flex items-center gap-1"
                  onClick={async () => {
                    for (const d of l.dialogue!) {
                      const ok = await speak(d.s, lang, rate);
                      if (!ok) break;
                      await new Promise((r) => setTimeout(r, 400 + d.s.length * 75));
                    }
                  }}
                >
                  <Volume2 size={14} /> Весь диалог
                </button>
              ) : undefined
            }
          >
            <div className="grid gap-2">
              {l.dialogue.map((d, i) => (
                <div key={i} className={cn("flex gap-2", i % 2 === 1 && "flex-row-reverse")}>
                  <div className={cn("max-w-[85%] rounded-2xl px-3 py-2", i % 2 === 1 ? "bg-accent-soft" : "bg-card-2 hairline")}>
                    <div className="text-[11px] text-muted font-semibold">{d.who}</div>
                    <div className="text-[15px]">{d.s}</div>
                    {d.py && showPy && <div className="text-[12px] text-accent">{d.py}</div>}
                    <div className="text-[12px] text-muted">{d.t}</div>
                  </div>
                  {lang && <SpeakButton text={d.s} lang={lang} rate={rate} label="" className="self-center" />}
                </div>
              ))}
            </div>
          </Section>
        ) : null}

        {l.reading && <ReadingBlock reading={l.reading} lang={lang} rate={rate} lessonId={l.id} />}

        {l.practice.length > 0 && (
          <Section id="practice" lessonId={l.id}>
            <div className="text-[12px] text-muted mb-2">Тренировка: проверка после каждого ответа. На оценку и навыки не влияет.</div>
            <div className="grid gap-5">
              {l.practice.map((ex, i) => (
                <PracticeItem key={i} id={exerciseId(l.id, "practice", i)} ex={ex} index={i} lessonId={l.id} subject={lessonRef.subject} rate={rate} />
              ))}
            </div>
          </Section>
        )}

        <Section id="notebook" lessonId={l.id}>
          <div className="text-[12px] text-muted mb-2 flex items-center gap-1">
            <NotebookPen size={13} /> Перепишите в тетрадь от руки:
          </div>
          <ul className="grid gap-1.5">
            {l.notebook.map((n, i) => (
              <li key={i} className="text-[14px] flex gap-2">
                <span className="text-accent">✎</span>
                <Rich text={n} />
              </li>
            ))}
          </ul>
          <NotesBox lessonId={l.id} initial={progress?.notes ?? ""} />
        </Section>

        <Section id="quiz" lessonId={l.id} noAutoMark>
          <div className="text-[14px]">
            {l.quiz.length} заданий · зачёт от 80%. Ответы и объяснения показываются только после отправки.
          </div>
          {progress?.attempts ? (
            <div className="text-[12px] text-muted mt-1">
              Попыток: {progress.attempts} · последний {progress.lastScore}% · лучший {progress.bestScore}%
            </div>
          ) : null}
          <Link href={`/study/exam?id=${encodeURIComponent(quizId)}`} className="block mt-3">
            <Button variant="primary" className="w-full">
              {progress?.attempts ? (passed ? "Пройти ещё раз" : "Пересдать мини-тест") : "Начать мини-тест"}
            </Button>
          </Link>
        </Section>

        <Section id="summary" lessonId={l.id}>
          <ul className="grid gap-1">
            {l.summary.map((s, i) => (
              <li key={i} className="text-[14px] flex gap-2">
                <span className="text-success">✓</span>
                <Rich text={s} />
              </li>
            ))}
          </ul>
        </Section>

        <Section id="homework" lessonId={l.id}>
          <ul className="grid gap-1.5">
            {l.homework.map((h, i) => (
              <li key={i} className="text-[14px] flex gap-2">
                <span className="text-accent">•</span>
                <Rich text={h} />
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between mt-3">
            <span className="text-[14px]">Домашнее задание выполнено</span>
            <Toggle checked={!!progress?.homeworkDone} onChange={(v) => setLessonHomework(l.id, v)} label="Домашнее задание выполнено" />
          </div>
          {lang && l.homework.length > 0 && (
            <ChatGPTButton className="mt-3" label="Проверить домашнюю работу в ChatGPT" prompt={`Я выполнил(а) домашнее задание по уроку «${l.title}». Задание: ${l.homework.join(" ")}\n\nПроверь мой ответ, объясни ошибки по-русски кратко:\n\n(вставьте свой ответ сюда)`} />
          )}
        </Section>

        <Section id="mistakes" lessonId={l.id}>
          {!errors?.length ? (
            <div className="text-[14px] text-muted">Ошибок по этому уроку пока нет. Ошибки мини-теста появятся здесь и в журнале ошибок.</div>
          ) : (
            <div className="grid gap-2">
              {errors.map((e) => (
                <div key={e.id} className="rounded-xl bg-card-2 hairline p-3 text-[13px]">
                  <Rich as="div" text={e.question} />
                  <div className="text-success mt-1">
                    Верно: <Rich text={e.correctAnswer ?? "—"} />
                  </div>
                  <div className="text-faint text-[11px]">
                    {formatDateShort(e.date)} · {e.status === "fixed" ? "исправлена" : "в повторении"}
                  </div>
                </div>
              ))}
              <Link href="/study/errors" className="text-[13px] text-accent font-semibold">
                Журнал ошибок →
              </Link>
            </div>
          )}
        </Section>

        <div className="grid grid-cols-2 gap-2 mt-2">
          {prev ? (
            <Link href={`/study/lesson?id=${prev.lesson.id}`}>
              <Button className="w-full">
                <ChevronLeft size={16} /> Назад
              </Button>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/study/lesson?id=${next.lesson.id}`}>
              <Button className="w-full">
                Следующий <ChevronRight size={16} />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

/** Раздел урока. Отмечается как просмотренный, когда попадает в поле зрения. */
function Section({ id, lessonId, children, right, noAutoMark }: { id: LessonSection; lessonId: string; children: React.ReactNode; right?: React.ReactNode; noAutoMark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (noAutoMark || !ref.current || typeof IntersectionObserver === "undefined") return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) t = setTimeout(() => void markLessonSection(lessonId, id), 2500);
        else if (t) clearTimeout(t);
      },
      { threshold: 0.4 },
    );
    io.observe(ref.current);
    return () => {
      io.disconnect();
      if (t) clearTimeout(t);
    };
  }, [id, lessonId, noAutoMark]);
  return (
    <div ref={ref} id={`sec-${id}`} className="scroll-mt-28">
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">{SECTION_RU[id]}</h2>
          {right}
        </div>
        {children}
      </Card>
    </div>
  );
}

function ReadingBlock({ reading, lang, rate, lessonId }: { reading: { title: string; text: string; translation?: string }; lang?: Lang; rate: number; lessonId: string }) {
  const [tr, setTr] = useState(false);
  return (
    <Section id="reading" lessonId={lessonId} right={lang ? <SpeakButton text={reading.text} lang={lang} rate={rate} /> : undefined}>
      <div className="font-semibold">{reading.title}</div>
      <Rich as="div" text={reading.text} className="text-[15px] leading-relaxed mt-1 whitespace-pre-line" />
      {reading.translation && (
        <>
          <button className="text-[13px] text-accent font-semibold mt-2" onClick={() => setTr((v) => !v)}>
            {tr ? "Скрыть перевод" : "Показать перевод"}
          </button>
          {tr && <Rich as="div" text={reading.translation} className="text-[14px] text-muted mt-1 whitespace-pre-line" />}
        </>
      )}
    </Section>
  );
}

function PracticeItem({ id, ex, index, lessonId, subject, rate }: { id: string; ex: import("@/lib/edu/types").Exercise; index: number; lessonId: string; subject: string; rate: number }) {
  const [value, setValue] = useState<UserAnswer>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  return (
    <div>
      <ExerciseView ex={ex} id={id} value={value} onChange={setValue} result={result} index={index} ttsRate={rate} />
      <div className="flex gap-2 mt-2">
        {!result ? (
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              const r = checkAnswer(ex, value);
              setResult(r);
              if (r.correct !== null) void logPractice(id, ex, lessonId, subject, value, r.correct);
            }}
          >
            {ex.kind === "write" || ex.kind === "speak" || ex.kind === "hanzi" ? "Показать критерии и образец" : "Проверить"}
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => {
              setResult(null);
              setValue(null);
            }}
          >
            Ещё раз
          </Button>
        )}
      </div>
    </div>
  );
}

function NotesBox({ lessonId, initial }: { lessonId: string; initial: string }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(true);
  useEffect(() => setV(initial), [initial]);
  return (
    <div className="mt-3">
      <textarea
        className="field w-full min-h-[80px]"
        placeholder="Мои заметки к уроку (необязательно)"
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          setSaved(false);
        }}
        onBlur={async () => {
          if (!saved) {
            await setLessonNotes(lessonId, v);
            setSaved(true);
          }
        }}
      />
    </div>
  );
}
