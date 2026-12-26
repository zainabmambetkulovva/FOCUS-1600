"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Check, ChevronLeft, ClipboardCheck, NotebookPen, Play, ShieldCheck, Wrench } from "lucide-react";
import { Button, Card, Pill, SectionTitle, cn, useToast } from "./ui";
import { db } from "@/lib/client/db";
import { live, patch } from "@/lib/client/store";
import { startSession } from "@/lib/client/actions";
import { cppContent, PASS_THRESHOLD } from "@/lib/cpp-curriculum";
import { formatDateShort, dateKey } from "@/lib/time";
import type { CppProgress } from "@/lib/types";

const MIN_PRACTICE = 2;

export function CppTopicView({ slug }: { slug: string }) {
  const content = cppContent(slug)!;
  const router = useRouter();
  const toast = useToast();
  const data = useLiveQuery(async () => {
    const topic = live(await db().cppTopic.where("slug").equals(slug).toArray())[0];
    if (!topic) return { topic: undefined, progress: undefined };
    const progress = live(await db().cppProgress.where("topicId").equals(topic.id).toArray())[0];
    return { topic, progress };
  }, [slug]);
  const [answers, setAnswers] = useState<(number | null)[]>(() => content.quiz.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const [notes, setNotes] = useState("");
  useEffect(() => setNotes(data?.progress?.notes ?? ""), [data?.progress?.notes]);

  if (!data) return null;
  const { topic, progress: p } = data;
  if (!topic || !p) return <div className="p-6 text-muted">Тема не найдена в локальных данных.</div>;

  const passed = p.status === "passed";
  const practiceDone = new Set(p.practiceDone ?? []);
  const update = (changes: Partial<CppProgress>) => patch("cppProgress", p.id, { ...changes, status: changes.status ?? (p.status === "not_started" ? "learning" : p.status) });
  const requirementsMet = p.theoryDone && p.notebookDone && practiceDone.size >= Math.min(MIN_PRACTICE, content.practice.length);

  const submitQuiz = async () => {
    if (answers.some((a) => a === null)) {
      toast({ text: "Ответьте на все вопросы", kind: "error" });
      return;
    }
    const correct = answers.filter((a, i) => a === content.quiz[i].answer).length;
    const score = Math.round((correct / content.quiz.length) * 100);
    setSubmitted(true);
    const ok = score >= PASS_THRESHOLD;
    const canPass = ok && requirementsMet;
    const verification = canPass
      ? `Подтверждено ${formatDateShort(dateKey(Date.now()))}: тест ${score}% (${correct}/${content.quiz.length}), практика ${practiceDone.size}/${content.practice.length}, конспект и теория отмечены.`
      : ok
        ? `Тест сдан (${score}%), но для зачёта нужны теория, конспект и минимум ${MIN_PRACTICE} практические задачи.`
        : `Тест ${score}% — нужно не менее ${PASS_THRESHOLD}%. Повторите теорию и попробуйте снова.`;
    await patch("cppProgress", p.id, {
      testScore: Math.max(score, p.testScore ?? 0),
      testAttempts: p.testAttempts + 1,
      status: canPass || passed ? "passed" : "learning",
      passedAt: canPass && !passed ? Date.now() : p.passedAt,
      verification: passed && !canPass ? p.verification : verification,
    });
    toast({ text: canPass ? "Тема подтверждена! Прогресс обновлён" : verification, kind: canPass ? "success" : "info" });
  };

  return (
    <div className="pb-6">
      <header className="safe-top px-4 pt-2 pb-2 sticky top-0 z-20 glass flex items-center gap-2">
        <Link href="/study/cpp" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <div className="min-w-0">
          <div className="text-[12px] text-muted">Тема {topic.sortOrder} из 24</div>
          <h1 className="text-[22px] font-bold tracking-tight leading-tight truncate">{content.title}</h1>
        </div>
      </header>

      <div className="px-4 mt-3 flex items-center gap-2">
        <Pill color={passed ? "#34D399" : p.status === "learning" ? "#5B52FF" : "#9497A5"}>{passed ? "Подтверждено" : p.status === "learning" ? "Изучаю" : "Не начато"}</Pill>
        {p.testScore !== null && <Pill color="#22D3EE">Лучший тест {p.testScore}%</Pill>}
        <Button
          size="sm"
          variant="primary"
          className="ml-auto"
          onClick={async () => {
            await startSession({ title: `C++: ${content.title}`, subject: "cpp", mode: "focus", plannedMinutes: 25 });
            if (p.status === "not_started") await update({});
            router.push("/focus");
          }}
        >
          <Play size={14} /> Занятие
        </Button>
      </div>

      <div className="px-4">
        <SectionTitle>Теория</SectionTitle>
        <Card className="p-4">
          <div className="grid gap-3 text-[15px] leading-relaxed">
            {content.theory.map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          </div>
          <CheckRow icon={<BookOpen size={16} />} label="Теорию изучил(а)" checked={p.theoryDone} onChange={(v) => update({ theoryDone: v })} />
        </Card>

        <SectionTitle>Что записать в тетрадь</SectionTitle>
        <Card className="p-4">
          <ul className="grid gap-2 text-[15px]">
            {content.notebook.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-accent">•</span>
                <code className="font-mono text-[13.5px] leading-relaxed break-words min-w-0">{t}</code>
              </li>
            ))}
          </ul>
          <CheckRow icon={<NotebookPen size={16} />} label="Записал(а) в тетрадь" checked={p.notebookDone} onChange={(v) => update({ notebookDone: v })} />
        </Card>

        <SectionTitle>Практические задачи</SectionTitle>
        <Card className="p-2">
          {content.practice.map((t, i) => {
            const done = practiceDone.has(i);
            return (
              <button
                key={i}
                className="w-full flex items-start gap-3 px-3 py-2.5 rounded-xl text-left active:bg-card-2"
                onClick={() => {
                  const next = new Set(practiceDone);
                  if (done) next.delete(i);
                  else next.add(i);
                  void update({ practiceDone: [...next].sort() });
                }}
              >
                <span className={cn("mt-0.5 h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0", done ? "bg-accent border-accent text-white" : "border-[var(--line-strong)]")}>
                  {done && <Check size={13} strokeWidth={3} />}
                </span>
                <span className="text-[15px]">
                  <Wrench size={13} className="inline mr-1 text-muted" />
                  {t}
                </span>
              </button>
            );
          })}
        </Card>

        <SectionTitle>Тест · зачёт от {PASS_THRESHOLD}%</SectionTitle>
        <div className="grid gap-3">
          {content.quiz.map((q, qi) => (
            <Card key={qi} className="p-4">
              <div className="font-semibold text-[15px] mb-2.5">
                {qi + 1}. {q.q}
              </div>
              <div className="grid gap-1.5">
                {q.options.map((o, oi) => {
                  const chosen = answers[qi] === oi;
                  const right = submitted && oi === q.answer;
                  const wrong = submitted && chosen && oi !== q.answer;
                  return (
                    <button
                      key={oi}
                      disabled={submitted}
                      onClick={() => setAnswers((a) => a.map((x, j) => (j === qi ? oi : x)))}
                      className={cn(
                        "text-left px-3.5 py-2.5 rounded-xl text-[14px] hairline transition-colors",
                        right ? "bg-success/15 text-success border-success/40" : wrong ? "bg-danger/15 text-danger" : chosen ? "bg-accent-soft text-fg border-accent/50" : "bg-card-2",
                      )}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            </Card>
          ))}
          {submitted ? (
            <Button
              onClick={() => {
                setSubmitted(false);
                setAnswers(content.quiz.map(() => null));
              }}
            >
              Пройти тест заново
            </Button>
          ) : (
            <Button variant="primary" size="lg" onClick={submitQuiz}>
              <ClipboardCheck size={18} /> Проверить знания
            </Button>
          )}
        </div>

        <SectionTitle>Заметки</SectionTitle>
        <textarea
          className="field min-h-[120px]"
          value={notes}
          placeholder="Вопросы, инсайты, ссылки на код…"
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (p.notes ?? "") && patch("cppProgress", p.id, { notes })}
        />

        <SectionTitle>Результат проверки</SectionTitle>
        <Card className="p-4 flex gap-3">
          <ShieldCheck size={20} className={passed ? "text-success" : "text-muted"} />
          <div className="text-[14px]">
            {p.verification ?? "Проверка ещё не проводилась."}
            <div className="text-[12px] text-faint mt-1">
              Попыток теста: {p.testAttempts}. Условия зачёта: теория + конспект + {MIN_PRACTICE} практические задачи + тест ≥ {PASS_THRESHOLD}%.
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function CheckRow({ icon, label, checked, onChange }: { icon: React.ReactNode; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!checked)} className={cn("mt-4 w-full flex items-center gap-2 h-11 px-3.5 rounded-xl text-[14px] font-semibold", checked ? "bg-success/15 text-success" : "bg-card-2 text-muted hairline")}>
      {checked ? <Check size={16} /> : icon} {label}
    </button>
  );
}
