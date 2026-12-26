"use client";
/** Страница предмета: дорожная карта уровней и модулей, текущий урок, тесты, навыки, ресурсы. */
import { SubjectIcon } from "@/components/Icon3D";
import { useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, ChevronDown, ChevronLeft, ClipboardCheck, ExternalLink, Lock, Play, Sparkles } from "lucide-react";
import { Button, Card, Pill, ProgressRing, SectionTitle, cn } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { getSubject, subjectAssessments } from "@/lib/edu/catalog";
import { progressMap, skillViews, subjectProgress } from "@/lib/edu/progress";
import type { SubjectId } from "@/lib/edu/types";
import { formatDateShort } from "@/lib/time";
import { SkillList } from "./SkillList";
import { ToneTable } from "./ToneTable";

export function SubjectView({ subject }: { subject: SubjectId }) {
  const def = getSubject(subject)!;
  const data = useLiveQuery(async () => {
    const d = db();
    const [lp, skills, attempts] = await Promise.all([
      d.lessonProgress.where("subject").equals(subject).toArray(),
      d.skillProgress.where("subject").equals(subject).toArray(),
      d.assessmentAttempt.where("subject").equals(subject).toArray(),
    ]);
    return { lp: live(lp), skills: live(skills), attempts: live(attempts).sort((a, b) => b.finishedAt - a.finishedAt) };
  }, [subject]);
  const [openModule, setOpenModule] = useState<string | null>(null);
  if (!data) return null;

  const prog = subjectProgress(subject, data.lp);
  const map = progressMap(data.lp);
  const diag = def.assessments.find((a) => a.kind === "diagnostic");
  const diagDone = diag && data.attempts.some((a) => a.assessmentId === diag.id);
  const currentModule = openModule ?? prog.current?.moduleId ?? null;
  const assessments = subjectAssessments(subject);
  const lastOf = (id: string) => data.attempts.find((a) => a.assessmentId === id);

  return (
    <div className="pb-6">
      <header className="safe-top px-4 pt-3 pb-2 sticky top-0 z-20 glass flex items-center gap-3">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <div className="min-w-0">
          <div className="text-[12px] text-muted uppercase tracking-[0.08em]">{def.title}</div>
          <h1 className="text-[26px] font-bold leading-tight">
            <span className="inline-flex items-center gap-2"><SubjectIcon icon={def.icon} size={22} />{def.titleRu}</span>
          </h1>
        </div>
      </header>

      <div className="px-4">
        <Card className="mt-4 p-5 relative overflow-hidden">
          <div className="absolute -left-16 -bottom-20 h-56 w-56 rounded-full blur-3xl opacity-20" style={{ background: def.color }} />
          <div className="relative flex items-center gap-4">
            <ProgressRing value={prog.pct / 100} size={104} stroke={10} gradient={def.gradient}>
              <div className="text-[24px] font-bold tabular leading-none">{prog.pct}%</div>
              <div className="text-[10px] text-muted mt-1">
                {prog.passed}/{prog.total} уроков
              </div>
            </ProgressRing>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] text-muted">
                Путь: {def.startLevel} → {def.targetLevel}
              </div>
              <div className="text-[15px] font-semibold mt-1">{prog.current ? `Сейчас: ${prog.current.moduleTitle}` : "Опубликованная программа пройдена"}</div>
              {prog.week && <div className="text-[12px] text-muted">Неделя программы: {prog.week}</div>}
              {def.extraGoal && <div className="text-[12px] text-faint mt-1">{def.extraGoal}</div>}
            </div>
          </div>
          <div className="relative text-[11px] text-faint mt-3">Процент — доля пройденных опубликованных уроков (мини-тест ≥ 80%), а не оценка уровня языка.</div>
          {prog.current && (
            <Link href={`/study/lesson?id=${prog.current.lesson.id}`} className="block mt-3 relative">
              <Button variant="primary" size="lg" className="w-full">
                <Play size={18} /> {map.get(prog.current.lesson.id) ? "Продолжить" : "Начать"}: {prog.current.lesson.title}
              </Button>
            </Link>
          )}
        </Card>

        {diag && !diagDone && (
          <Card className="mt-3 p-4">
            <div className="flex items-center gap-2 font-semibold">
              <Sparkles size={16} className="text-accent" /> Диагностика не пройдена
            </div>
            <p className="text-[13px] text-muted mt-1">{diag.description}</p>
            {diag.disclaimer && <p className="text-[12px] text-faint mt-1">{diag.disclaimer}</p>}
            <Link href={`/study/exam?id=${diag.id}`} className="block mt-3">
              <Button className="w-full">Пройти диагностику</Button>
            </Link>
          </Card>
        )}

        {subject === "chinese" && (
          <>
            <SectionTitle>Тоны путунхуа</SectionTitle>
            <ToneTable />
          </>
        )}

        <SectionTitle>Дорожная карта</SectionTitle>
        <div className="grid gap-3">
          {def.levels.map((level) => {
            const lessonsInLevel = level.modules.flatMap((m) => m.lessons);
            const published = lessonsInLevel.length > 0;
            return (
              <Card key={level.code} className="overflow-hidden">
                <div className="px-4 pt-4 pb-2">
                  <div className="flex items-center gap-2">
                    <div className="font-bold text-[17px]">{level.title}</div>
                    {!published && (
                      <Pill color="#94A3B8">
                        <Lock size={11} /> скоро
                      </Pill>
                    )}
                  </div>
                  <div className="text-[13px] text-muted mt-0.5">{level.description}</div>
                  {level.goals && (
                    <ul className="mt-2 grid gap-0.5">
                      {level.goals.map((g) => (
                        <li key={g} className="text-[12px] text-muted">
                          • {g}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
                  {level.modules.map((mod) => {
                    const passed = mod.lessons.filter((l) => map.get(l.id)?.status === "passed").length;
                    const open = currentModule === mod.id;
                    return (
                      <div key={mod.id}>
                        <button className="w-full flex items-center gap-3 px-4 py-3 text-left" onClick={() => setOpenModule(open ? "__none" : mod.id)}>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-[15px]">{mod.title}</div>
                            <div className="text-[12px] text-muted">{mod.lessons.length ? `${passed}/${mod.lessons.length} уроков` : "Контент в разработке"}</div>
                          </div>
                          <ChevronDown size={18} className={cn("text-muted transition-transform", open && "rotate-180")} />
                        </button>
                        {open && (
                          <div className="pb-2">
                            {mod.description && <div className="px-4 text-[12px] text-faint pb-2">{mod.description}</div>}
                            {mod.lessons.map((l) => {
                              const p = map.get(l.id);
                              const done = p?.status === "passed";
                              const isCur = prog.current?.lesson.id === l.id;
                              return (
                                <Link key={l.id} href={`/study/lesson?id=${l.id}`} className={cn("flex items-center gap-3 px-4 py-2.5 active:bg-card-2", isCur && "bg-accent-soft")}>
                                  <div
                                    className={cn(
                                      "h-7 w-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0",
                                      done ? "bg-success text-white" : l.kind === "assessment" ? "bg-[#F59E0B]/20 text-[#F59E0B]" : "bg-card-2 hairline text-muted",
                                    )}
                                  >
                                    {done ? <Check size={14} strokeWidth={3} /> : l.kind === "assessment" ? <ClipboardCheck size={13} /> : l.id.split("-").pop()}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-[14px] font-medium truncate">{l.title}</div>
                                    <div className="text-[11px] text-muted truncate">
                                      Нед. {l.week}
                                      {l.native ? ` · ${l.native}` : ""}
                                      {p?.method === "test_out" ? " · экстерном" : ""}
                                      {p?.bestScore != null ? ` · лучший ${p.bestScore}%` : ""}
                                    </div>
                                  </div>
                                  {l.tags?.includes("sat") && <Pill color="#5B52FF">SAT</Pill>}
                                  {l.tags?.includes("it") && <Pill color="#22D3EE">IT</Pill>}
                                </Link>
                              );
                            })}
                            {mod.planned && (
                              <div className="px-4 pt-2">
                                <div className="text-[12px] text-faint">Запланированные темы (уроки ещё не опубликованы):</div>
                                <ul className="mt-1 grid gap-0.5">
                                  {mod.planned.map((t) => (
                                    <li key={t} className="text-[12px] text-muted">
                                      ◦ {t}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>

        <SectionTitle>Тесты и экзамены</SectionTitle>
        <Card className="divide-y divide-[var(--line)]">
          {assessments.map((a) => {
            const last = lastOf(a.id);
            return (
              <Link key={a.id} href={`/study/exam?id=${a.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-card-2">
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium truncate">{a.title}</div>
                  <div className="text-[11px] text-muted">
                    {a.week ? `Неделя ${a.week} · ` : ""}
                    {last ? `${formatDateShort(last.date)}: ${last.total ? `${last.scorePct}%` : "открытые задания"}${a.passPct && last.total ? (last.passed ? " · зачёт" : " · не зачтено") : ""}` : "не пройден"}
                  </div>
                </div>
                {last?.passed && a.passPct > 0 && <Check size={16} className="text-success" />}
              </Link>
            );
          })}
        </Card>

        <SectionTitle>Навыки</SectionTitle>
        <SkillList views={skillViews(subject, data.skills)} />

        <SectionTitle>Ресурсы</SectionTitle>
        <Card className="divide-y divide-[var(--line)]">
          {def.resources.map((r) => (
            <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 active:bg-card-2">
              <div className="flex-1">
                <div className="font-medium text-[14px]">{r.title}</div>
                <div className="text-[12px] text-muted">{r.note}</div>
              </div>
              <ExternalLink size={15} className="text-muted" />
            </a>
          ))}
        </Card>
      </div>
    </div>
  );
}
