"use client";
/**
 * Прохождение теста: правильные ответы НЕ показываются до отправки. Черновик ответов сохраняется локально
 * (переживает перезагрузку). После отправки — разбор, ошибки в журнал, навыки, пересдача.
 */
import { Lori, moodForScore } from "@/components/Lori";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Clock, RotateCcw, X } from "lucide-react";
import { Button, Card, ConfirmSheet, Pill, cn } from "@/components/ui";
import { assessmentItems, lessonById, quizAssessmentId, type AssessmentItem } from "@/lib/edu/catalog";
import { checkAnswer, type UserAnswer } from "@/lib/edu/grade";
import type { AssessmentDef } from "@/lib/edu/types";
import { isGraded } from "@/lib/edu/types";
import { getLearningSettings, submitAssessment, subjectTitle, type SubmitResult } from "@/lib/client/edu";
import { ExerciseView } from "./ExerciseView";
import { Rich } from "./Rich";

interface Draft {
  seed: string;
  startedAt: number;
  answers: Record<string, UserAnswer>;
  idx: number;
}

const KIND_RU: Record<string, string> = {
  lesson_quiz: "Мини-тест урока",
  diagnostic: "Диагностика",
  weekly: "Проверка недели",
  monthly: "Контрольная за месяц",
  final: "Итоговый экзамен",
  level_check: "Проверка уровня",
  sat_practice: "SAT-практика",
};

const draftKey = (id: string) => `focus-exam-draft:${id}`;

function loadDraft(id: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function isAnswered(v: UserAnswer): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.some((x) => x && x.length > 0);
  return true;
}

export function ExamRunner({ def, testOut }: { def: AssessmentDef; testOut: boolean }) {
  const router = useRouter();
  const [phase, setPhase] = useState<"intro" | "run" | "done">("intro");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(0.9);
  const [saved, setSaved] = useState<Draft | null>(null);

  useEffect(() => {
    setSaved(loadDraft(def.id));
    getLearningSettings().then((s) => setRate(s.ttsRate));
  }, [def.id]);

  const items: AssessmentItem[] = useMemo(() => (draft ? assessmentItems(def, draft.seed) : []), [def, draft?.seed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (draft && phase === "run") localStorage.setItem(draftKey(def.id), JSON.stringify(draft));
  }, [draft, phase, def.id]);

  const start = (d?: Draft | null) => {
    const nd = d ?? { seed: String(Date.now()), startedAt: Date.now(), answers: {}, idx: 0 };
    setDraft(nd);
    setResult(null);
    setPhase("run");
    window.scrollTo(0, 0);
  };

  const submit = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const r = await submitAssessment(
        def,
        items.map((item) => ({ item, answer: draft.answers[item.id] ?? null })),
        draft.startedAt,
        { testOut },
      );
      localStorage.removeItem(draftKey(def.id));
      setSaved(null);
      setResult(r);
      setPhase("done");
      window.scrollTo(0, 0);
    } finally {
      setBusy(false);
    }
  };

  const backHref = def.lessonId ? `/study/lesson?id=${def.lessonId}` : `/study/${def.subject}`;

  return (
    <div className="pb-10">
      <header className="safe-top px-4 pt-3 flex items-center gap-3 sticky top-0 z-20 glass pb-2">
        <button
          onClick={() => (phase === "run" ? setConfirm(true) : router.push(backHref))}
          className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0"
          aria-label="Назад"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-muted truncate">
            {subjectTitle(def.subject)} · {KIND_RU[def.kind] ?? def.kind}
            {testOut ? " · экстерном" : ""}
          </div>
          <div className="text-[16px] font-bold truncate">{def.title}</div>
        </div>
        {phase === "run" && draft && def.timeLimitSec && <Timer startedAt={draft.startedAt} limit={def.timeLimitSec} onExpire={submit} />}
      </header>

      {phase === "intro" && (
        <div className="px-4 mt-4">
          <Card className="p-5">
            <Rich as="p" text={def.description} className="text-[15px]" />
            <div className="flex flex-wrap gap-1.5 mt-3">
              <Pill color="#5B52FF">{assessmentItems(def, "preview").length} заданий</Pill>
              {def.timeLimitSec && (
                <Pill color="#F59E0B">
                  <Clock size={11} /> {Math.round(def.timeLimitSec / 60)} мин
                </Pill>
              )}
              {def.passPct > 0 ? <Pill color="#34D399">зачёт от {def.passPct}%</Pill> : <Pill color="#94A3B8">без оценки «сдал/не сдал»</Pill>}
            </div>
            <ul className="mt-3 grid gap-1 text-[13px] text-muted">
              <li>• Правильные ответы и объяснения показываются только после отправки.</li>
              <li>• Можно переходить между заданиями и менять ответы до отправки.</li>
              <li>• Открытые задания (письмо, речь, иероглифы) не входят в процент — проверьте их по критериям или в ChatGPT.</li>
              <li>• Ошибки автоматически попадут в журнал ошибок.</li>
            </ul>
            {def.disclaimer && (
              <div className="mt-3 rounded-xl bg-card-2 hairline p-3 text-[12px] text-muted flex gap-2">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-[#F59E0B]" />
                <span>{def.disclaimer}</span>
              </div>
            )}
            {saved && (
              <Button variant="primary" size="lg" className="w-full mt-4" onClick={() => start(saved)}>
                Продолжить начатую попытку
              </Button>
            )}
            <Button variant={saved ? "secondary" : "primary"} size="lg" className="w-full mt-2" onClick={() => start(null)}>
              {saved ? "Начать заново" : "Начать"}
            </Button>
          </Card>
        </div>
      )}

      {phase === "run" && draft && items.length > 0 && (
        <RunView
          items={items}
          draft={draft}
          setDraft={setDraft}
          rate={rate}
          onFinish={() => {
            const missing = items.filter((it) => isGraded(it.ex) && !isAnswered(draft.answers[it.id])).length;
            if (missing && !window.confirm(`Без ответа: ${missing}. Отправить тест?`)) return;
            void submit();
          }}
          busy={busy}
        />
      )}

      {phase === "done" && result && draft && <Results def={def} items={items} draft={draft} result={result} rate={rate} onRetry={() => start(null)} backHref={backHref} />}

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Выйти из теста?"
        text="Ответы сохранены как черновик на этом устройстве — тест можно продолжить позже."
        confirmLabel="Выйти"
        onConfirm={() => router.push(backHref)}
      />
    </div>
  );
}

function Timer({ startedAt, limit, onExpire }: { startedAt: number; limit: number; onExpire: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.round(limit - (now - startedAt) / 1000));
  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      onExpire();
    }
  }, [left, onExpire]);
  return (
    <div className={cn("tabular text-[14px] font-semibold px-2.5 h-8 rounded-full flex items-center gap-1", left < 60 ? "bg-danger/15 text-danger" : "bg-card hairline")}>
      <Clock size={13} />
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </div>
  );
}

function RunView({ items, draft, setDraft, rate, onFinish, busy }: { items: AssessmentItem[]; draft: Draft; setDraft: (d: Draft) => void; rate: number; onFinish: () => void; busy: boolean }) {
  const idx = Math.min(draft.idx, items.length - 1);
  const item = items[idx];
  const answered = items.filter((it) => isAnswered(draft.answers[it.id])).length;
  const go = (i: number) => {
    setDraft({ ...draft, idx: Math.max(0, Math.min(items.length - 1, i)) });
    window.scrollTo(0, 0);
  };
  return (
    <div className="px-4 mt-3">
      <div className="h-1.5 rounded-full bg-card-2 overflow-hidden">
        <div className="h-full bg-accent transition-all" style={{ width: `${(answered / items.length) * 100}%` }} />
      </div>
      <div className="flex gap-1 mt-2 overflow-x-auto no-scrollbar pb-1">
        {items.map((it, i) => (
          <button
            key={it.id}
            onClick={() => go(i)}
            className={cn("h-7 min-w-7 px-1.5 rounded-lg text-[11px] font-semibold tabular hairline shrink-0", i === idx ? "bg-accent text-white" : isAnswered(draft.answers[it.id]) ? "bg-accent-soft text-accent" : "bg-card text-muted")}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <Card className="p-4 mt-3">
        <ExerciseView
          key={item.id}
          ex={item.ex}
          id={item.id}
          index={idx}
          value={draft.answers[item.id] ?? null}
          onChange={(v) => setDraft({ ...draft, answers: { ...draft.answers, [item.id]: v } })}
          result={null}
          ttsRate={rate}
          showHint={false}
        />
      </Card>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Button disabled={idx === 0} onClick={() => go(idx - 1)}>
          <ChevronLeft size={16} /> Назад
        </Button>
        {idx < items.length - 1 ? (
          <Button variant="primary" onClick={() => go(idx + 1)}>
            Далее <ChevronRight size={16} />
          </Button>
        ) : (
          <Button variant="primary" disabled={busy} onClick={onFinish}>
            Отправить
          </Button>
        )}
      </div>
      {idx < items.length - 1 && (
        <button className="block mx-auto mt-4 text-[13px] text-muted" disabled={busy} onClick={onFinish}>
          Отправить тест ({answered}/{items.length} отвечено)
        </button>
      )}
    </div>
  );
}

function Results({ def, items, draft, result, rate, onRetry, backHref }: { def: AssessmentDef; items: AssessmentItem[]; draft: Draft; result: SubmitResult; rate: number; onRetry: () => void; backHref: string }) {
  const [filter, setFilter] = useState<"wrong" | "all">("wrong");
  const shown = items.filter((it) => filter === "all" || checkAnswer(it.ex, draft.answers[it.id] ?? null).correct !== true);
  return (
    <div className="px-4 mt-4">
      <Card className="p-5 text-center">
        {result.total > 0 ? (
          <>
            <div className="flex justify-center mb-2"><Lori mood={moodForScore(result.scorePct)} size={96} bodyOnly /></div>
            <div className={cn("text-[48px] font-bold tabular leading-none", def.passPct > 0 ? (result.passed ? "text-success" : "text-danger") : "")}>{result.scorePct}%</div>
            <div className="text-[14px] text-muted mt-1">
              Верно {result.correct} из {result.total}
              {result.open ? ` · открытых заданий: ${result.open}` : ""}
            </div>
            {def.passPct > 0 && (
              <div className={cn("mt-2 font-semibold", result.passed ? "text-success" : "text-danger")}>
                {result.passed ? "Зачёт" : `Не зачтено — нужно ${def.passPct}%`}
              </div>
            )}
          </>
        ) : (
          <div className="text-[15px]">Все задания открытые — проверьте их по критериям ниже или в ChatGPT.</div>
        )}
        {result.addedWords > 0 && <div className="text-[13px] text-accent mt-2">+{result.addedWords} слов добавлено в словарь</div>}
        {def.disclaimer && <div className="text-[11px] text-faint mt-3">{def.disclaimer}</div>}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Button onClick={onRetry}>
            <RotateCcw size={15} /> Пересдать
          </Button>
          <Link href={backHref}>
            <Button variant="primary" className="w-full">
              Готово
            </Button>
          </Link>
        </div>
      </Card>

      {result.candidates.length > 0 && (
        <Card className="p-4 mt-3">
          <div className="font-semibold">Результаты диагностики по темам</div>
          <div className="text-[12px] text-muted mt-1">Темы, решённые верно, можно сдать экстерном: мини-тест урока ≥ 80% засчитает урок. Остальные — учите по порядку.</div>
          <div className="grid gap-1.5 mt-3">
            {result.candidates.map((c) => {
              const ref = lessonById(c.lessonId);
              if (!ref) return null;
              return (
                <div key={c.lessonId} className="flex items-center gap-2 text-[13px]">
                  {c.ok ? <Check size={14} className="text-success shrink-0" /> : <X size={14} className="text-danger shrink-0" />}
                  <span className="flex-1 truncate">{ref.lesson.title}</span>
                  {c.ok ? (
                    <Link href={`/study/exam?id=${encodeURIComponent(quizAssessmentId(c.lessonId))}&testout=1`} className="text-accent font-semibold shrink-0">
                      Экстерном
                    </Link>
                  ) : (
                    <Link href={`/study/lesson?id=${c.lessonId}`} className="text-muted shrink-0">
                      Урок
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between mt-5 mb-2 px-1">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">Разбор</h3>
        <div className="flex gap-1">
          {(["wrong", "all"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={cn("h-7 px-2.5 rounded-full text-[12px] font-semibold hairline", filter === f ? "bg-accent-soft text-accent" : "bg-card text-muted")}>
              {f === "wrong" ? "Ошибки и открытые" : "Все"}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <Card className="p-4 text-[14px] text-muted">Ошибок нет.</Card>}
      <div className="grid gap-3">
        {shown.map((it) => {
          const value = draft.answers[it.id] ?? null;
          return (
            <Card key={it.id} className="p-4">
              <ExerciseView ex={it.ex} id={it.id} index={items.indexOf(it)} value={value} onChange={() => undefined} result={checkAnswer(it.ex, value)} ttsRate={rate} showHint={false} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
