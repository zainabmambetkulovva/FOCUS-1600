"use client";
/**
 * Единый журнал ошибок всех предметов. Ошибки из тестов попадают сюда автоматически;
 * повторение через 1 → 3 → 7 → 14 дней. Ответ при повторении проверяется заново (для заданий из программы).
 */
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import Link from "next/link";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button, Card, Empty, Field, Pill, Segmented, Sheet, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live, put } from "@/lib/client/store";
import { useNow } from "@/lib/client/hooks";
import { deleteError, errorExercise, reviewErrorEntry, selfReviewError, setErrorReason, subjectTitle } from "@/lib/client/edu";
import { ERROR_STEPS } from "@/lib/edu/srs";
import { formatDateShort, dateKey } from "@/lib/time";
import type { ErrorEntry } from "@/lib/types";
import type { CheckResult, UserAnswer } from "@/lib/edu/grade";
import { ExerciseView } from "./ExerciseView";
import { Rich } from "./Rich";

export const ERROR_REASONS: Record<string, string> = {
  unknown: "Причина не указана",
  concept: "Не знаю тему",
  careless: "Невнимательность",
  time: "Не хватило времени",
  misread: "Неверно прочитал(а)",
  vocabulary: "Незнакомые слова",
  grammar: "Грамматика",
  calc: "Ошибка в вычислениях",
  other: "Другое",
};

const STATUS_RU: Record<string, string> = { open: "Новая", reviewing: "Повторяю", fixed: "Исправлена" };

export function ErrorJournal({ only }: { only?: (e: ErrorEntry) => boolean }) {
  const now = useNow(60_000);
  const [tab, setTab] = useState<"due" | "open" | "fixed">("due");
  const [subject, setSubject] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const [reviewing, setReviewing] = useState<ErrorEntry | null>(null);
  const rows = useLiveQuery(async () => live(await db().errorJournal.toArray()), []);
  const list = useMemo(() => {
    if (!rows || now === null) return [];
    return rows
      .filter((e) => !only || only(e))
      .filter((e) => subject === "all" || e.subject === subject)
      .filter((e) => (tab === "fixed" ? e.status === "fixed" : e.status !== "fixed" && (tab === "open" || (e.nextReviewAt ?? 0) <= now)))
      .sort((a, b) => (tab === "due" ? (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0) : a.date < b.date ? 1 : -1));
  }, [rows, now, only, subject, tab]);
  if (!rows || now === null) return null;
  const scoped = rows.filter((e) => !only || only(e));
  const subjects = [...new Set(scoped.map((e) => e.subject))];
  const dueCount = scoped.filter((e) => e.status !== "fixed" && (e.nextReviewAt ?? 0) <= now).length;
  const reasons = Object.entries(scoped.filter((e) => e.status !== "fixed").reduce<Record<string, number>>((a, e) => ((a[e.reason] = (a[e.reason] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <div className="flex gap-2 mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          className="flex-1"
          options={[
            { value: "due", label: `Сегодня${dueCount ? ` · ${dueCount}` : ""}` },
            { value: "open", label: "Открытые" },
            { value: "fixed", label: "Исправлены" },
          ]}
        />
        <Button variant="primary" onClick={() => setAdding(true)} ariaLabel="Добавить ошибку">
          <Plus size={18} />
        </Button>
      </div>
      {subjects.length > 1 && (
        <div className="flex gap-1.5 mt-3 overflow-x-auto no-scrollbar">
          {["all", ...subjects].map((s) => (
            <button key={s} onClick={() => setSubject(s)} className={cn("h-8 px-3 rounded-full text-[13px] font-semibold hairline shrink-0", subject === s ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
              {s === "all" ? "Все" : subjectTitle(s)}
            </button>
          ))}
        </div>
      )}
      {reasons.length > 0 && tab !== "fixed" && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {reasons.map(([r, n]) => (
            <Pill key={r} color="#F472B6">
              {ERROR_REASONS[r] ?? r}: {n}
            </Pill>
          ))}
        </div>
      )}
      <div className="text-[12px] text-faint mt-3 px-1">Повторение через {ERROR_STEPS.join(" → ")} дней. После верного ответа на последнем шаге ошибка считается исправленной.</div>
      {list.length === 0 ? (
        <Empty
          title={tab === "due" ? "На сегодня повторять нечего" : tab === "fixed" ? "Пока нет исправленных ошибок" : "Журнал пуст"}
          text={tab === "due" ? "Ошибки из тестов появляются здесь автоматически в день повторения." : "Ошибки из мини-тестов и экзаменов попадают сюда автоматически. Можно добавить и вручную."}
        />
      ) : (
        <div className="grid gap-3 mt-3">
          {list.map((e) => (
            <ErrorCard key={e.id} e={e} now={now} onReview={() => setReviewing(e)} />
          ))}
        </div>
      )}
      <AddErrorSheet open={adding} onClose={() => setAdding(false)} />
      <ReviewSheet entry={reviewing} onClose={() => setReviewing(null)} />
    </div>
  );
}

function ErrorCard({ e, now, onReview }: { e: ErrorEntry; now: number; onReview: () => void }) {
  const due = e.status !== "fixed" && (e.nextReviewAt ?? 0) <= now;
  return (
    <Card className={cn("p-4", e.status === "fixed" && "opacity-70")}>
      <div className="flex items-center gap-2 text-[12px] text-muted flex-wrap">
        <span>{formatDateShort(e.date)}</span>·<span>{subjectTitle(e.subject)}</span>
        {e.section && <span>· {e.section === "math" ? "SAT Math" : "SAT R&W"}</span>}
        {e.topicName && <span className="truncate max-w-[160px]">· {e.topicName}</span>}
        {e.occurrences > 1 && <Pill color="#F87171">×{e.occurrences}</Pill>}
      </div>
      <Rich as="div" text={e.question} className="text-[15px] mt-1.5 whitespace-pre-wrap" />
      <div className="grid gap-1 mt-2 text-[13px]">
        {e.myAnswer && (
          <div className="text-danger">
            Мой ответ: <Rich text={e.myAnswer} />
          </div>
        )}
        {e.correctAnswer && (
          <div className="text-success">
            Верно: <Rich text={e.correctAnswer} />
          </div>
        )}
      </div>
      {e.explanation && <Rich as="div" text={e.explanation} className="text-[13px] text-muted mt-2 whitespace-pre-wrap" />}
      <div className="flex items-center gap-2 mt-3 flex-wrap">
        <select className="h-8 rounded-full bg-card-2 hairline text-[12px] px-2" value={e.reason} onChange={(ev) => setErrorReason(e, ev.target.value)} aria-label="Причина ошибки">
          {Object.entries(ERROR_REASONS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <Pill color={e.status === "fixed" ? "#34D399" : "#FBBF24"}>
          {STATUS_RU[e.status] ?? e.status} · шаг {Math.min(e.stage, ERROR_STEPS.length)}/{ERROR_STEPS.length}
        </Pill>
        {e.status !== "fixed" && e.nextReviewAt && !due && <span className="text-[12px] text-faint">повтор {formatDateShort(dateKey(e.nextReviewAt))}</span>}
        <div className="ml-auto flex items-center gap-3">
          {e.status !== "fixed" && (
            <button onClick={onReview} className={cn("text-[13px] font-semibold inline-flex items-center gap-1", due ? "text-accent" : "text-muted")}>
              <RotateCcw size={14} /> Повторить
            </button>
          )}
          {e.lessonId && (
            <Link href={`/study/lesson?id=${encodeURIComponent(e.lessonId)}`} className="text-[13px] text-muted">
              Урок
            </Link>
          )}
          <button onClick={() => deleteError(e.id)} aria-label="Удалить" className="text-faint">
            <Trash2 size={16} />
          </button>
        </div>
      </div>
    </Card>
  );
}

function ReviewSheet({ entry, onClose }: { entry: ErrorEntry | null; onClose: () => void }) {
  const ex = entry ? errorExercise(entry) : undefined;
  const [value, setValue] = useState<UserAnswer>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const toast = useToast();
  const close = () => {
    setValue(null);
    setResult(null);
    onClose();
  };
  return (
    <Sheet open={!!entry} onClose={close} title="Повторение ошибки" full>
      {entry && ex && (
        <>
          <ExerciseView ex={ex} id={`${entry.exerciseId}:review`} value={value} onChange={setValue} result={result} />
          {!result ? (
            <Button
              variant="primary"
              size="lg"
              className="w-full mt-4"
              onClick={async () => {
                const r = await reviewErrorEntry(entry, ex, value);
                setResult(r as CheckResult);
                if ((r as CheckResult).correct) toast({ text: "Верно — следующий повтор позже", kind: "success" });
              }}
            >
              Проверить
            </Button>
          ) : (
            <Button size="lg" className="w-full mt-4" onClick={close}>
              Готово
            </Button>
          )}
        </>
      )}
      {entry && !ex && (
        <>
          <Rich as="div" text={entry.question} className="text-[16px] whitespace-pre-wrap" />
          <p className="text-[14px] text-muted mt-3">Решите задание заново в тетради, затем сравните с правильным ответом и честно отметьте результат.</p>
          {result ? (
            <>
              <div className="mt-3 rounded-2xl bg-card-2 hairline p-3 text-[14px]">
                Верно: <Rich text={entry.correctAnswer ?? "—"} />
                {entry.explanation && <Rich as="div" text={entry.explanation} className="text-muted mt-1" />}
              </div>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <Button
                  variant="danger"
                  onClick={async () => {
                    await selfReviewError(entry, false);
                    close();
                  }}
                >
                  Ошибся(лась)
                </Button>
                <Button
                  variant="success"
                  onClick={async () => {
                    await selfReviewError(entry, true);
                    close();
                  }}
                >
                  Решил(а) верно
                </Button>
              </div>
            </>
          ) : (
            <Button variant="primary" size="lg" className="w-full mt-4" onClick={() => setResult({ correct: null, expected: entry.correctAnswer ?? "", given: "" })}>
              Показать ответ
            </Button>
          )}
        </>
      )}
    </Sheet>
  );
}

const MANUAL_SUBJECTS = [
  { value: "math", label: "Математика / SAT Math" },
  { value: "english", label: "English / SAT R&W" },
  { value: "turkish", label: "Турецкий" },
  { value: "chinese", label: "Китайский" },
  { value: "cpp", label: "C++" },
];

function AddErrorSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [subject, setSubject] = useState("math");
  const [sat, setSat] = useState(false);
  const [topic, setTopic] = useState("");
  const [question, setQuestion] = useState("");
  const [mine, setMine] = useState("");
  const [right, setRight] = useState("");
  const [reason, setReason] = useState("concept");
  const [expl, setExpl] = useState("");
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Новая ошибка" full>
      <Field label="Предмет">
        <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
          {MANUAL_SUBJECTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>
      {(subject === "math" || subject === "english") && (
        <label className="flex items-center gap-2 mb-3 text-[14px]">
          <input type="checkbox" checked={sat} onChange={(e) => setSat(e.target.checked)} /> Задание SAT (Bluebook, практика)
        </label>
      )}
      <Field label="Тема">
        <input className="field" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="например, Quadratics" />
      </Field>
      <Field label="Задание (кратко)">
        <textarea className="field min-h-[90px]" value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Мой ответ">
          <input className="field" value={mine} onChange={(e) => setMine(e.target.value)} />
        </Field>
        <Field label="Правильный">
          <input className="field" value={right} onChange={(e) => setRight(e.target.value)} />
        </Field>
      </div>
      <Field label="Причина">
        <select className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
          {Object.entries(ERROR_REASONS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Объяснение / правило">
        <textarea className="field min-h-[80px]" value={expl} onChange={(e) => setExpl(e.target.value)} />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          if (!question.trim()) return toast({ text: "Опишите задание", kind: "error" });
          const now = Date.now();
          await put("errorJournal", {
            date: dateKey(now),
            subject,
            section: sat ? (subject === "math" ? "math" : "rw") : null,
            topicId: null,
            topicName: topic.trim() || null,
            lessonId: null,
            exerciseId: null,
            question: question.trim(),
            myAnswer: mine || null,
            correctAnswer: right || null,
            reason,
            explanation: expl || null,
            difficulty: null,
            status: "open",
            stage: 0,
            nextReviewAt: now + 86_400_000,
            occurrences: 1,
            fixedAt: null,
            reviewed: false,
          });
          setQuestion("");
          setMine("");
          setRight("");
          setExpl("");
          setTopic("");
          onClose();
        }}
      >
        Сохранить
      </Button>
    </Sheet>
  );
}
