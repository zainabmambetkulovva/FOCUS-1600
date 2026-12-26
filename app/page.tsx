"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Check, ChevronRight, CornerUpRight, Pause, Play, Plus, SkipForward, Square, Timer, Cloud, CloudOff, RefreshCw } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { Lori } from "@/components/Lori";
import { SubjectIcon } from "@/components/Icon3D";
import { Card, ProgressRing, SectionTitle, cn, useToast } from "@/components/ui";
import { Timeline, categoryColor } from "@/components/Timeline";
import { TaskSheet } from "@/components/TaskSheet";
import { ModeSheet } from "@/components/ModeSheet";
import { Checklist } from "@/components/Checklist";
import { DayJournal } from "@/components/DayJournal";
import { useProfile } from "@/components/ort/common";
import { isChosen, type StudySubjectId } from "@/lib/starter";
import { AddTaskSheet } from "@/components/AddTaskSheet";
import { useNow, useSettings, useSyncState } from "@/lib/client/hooks";
import { dayProgress, useThreeDays } from "@/lib/client/day";
import { currentAndNext } from "@/lib/schedule";
import { dateKey, formatClock, formatDateLong, formatDuration, formatMinutesHuman, minToHHMM, WEEKDAYS_RU, zonedParts } from "@/lib/time";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import {
  activeSession,
  ensureDayPlan,
  finishSession,
  pauseSession,
  postponeTask,
  realizeTask,
  resumeSession,
  sessionElapsedMs,
  setTaskStatus,
  startTaskSession,
} from "@/lib/client/actions";
import { isStudyCategory, CATEGORY_META, type Category } from "@/lib/defaults";
import { bestSat, cppPlanPercent, studyMinutesByDate } from "@/lib/metrics";
import type { DailyTask } from "@/lib/types";

export default function TodayPage() {
  const now = useNow(1000);
  const today = now === null ? null : dateKey(now);
  const days = useThreeDays(today);
  const settings = useSettings();
  const router = useRouter();
  const toast = useToast();
  const [sheetTask, setSheetTask] = useState<DailyTask | null>(null);
  const [modeOpen, setModeOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Переход через полночь: создаём план нового дня.
  useEffect(() => {
    if (today) void ensureDayPlan(today);
  }, [today]);

  const session = useLiveQuery(() => activeSession(), []);
  const profile = useProfile();
  const pick = (id: StudySubjectId) => isChosen(profile?.studySubjects, id);
  const goalCount = (["ort", "sat", "cpp"] as const).filter((x) => pick(x)).length;
  const ortDiag = useLiveQuery(async () => {
    const all = live(await db().ortAttempt.toArray());
    return all.filter((a) => a.testId === "diag-main" && a.status === "finished").sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0] ?? null;
  }, []);
  const extra = useLiveQuery(async () => {
    if (!today) return null;
    const [sessions, tasks, comps, sat, cppP, cppT] = await Promise.all([
      db().studySession.where("date").equals(today).toArray(),
      db().dailyTask.where("date").equals(today).toArray(),
      db().taskCompletion.where("date").equals(today).toArray(),
      db().satResult.toArray(),
      db().cppProgress.toArray(),
      db().cppTopic.count(),
    ]);
    return { sessions: live(sessions), tasks: live(tasks), comps: live(comps), sat: live(sat), cppP: live(cppP), cppTotal: cppT };
  }, [today]);

  const cn2 = useMemo(() => {
    if (!days || now === null) return null;
    return currentAndNext(now, [
      { date: days.yesterday.date, tasks: days.yesterday.tasks },
      { date: days.today.date, tasks: days.today.tasks },
      { date: days.tomorrow.date, tasks: days.tomorrow.tasks },
    ]);
  }, [days, now]);

  if (now === null || !today || !days) return <div className="h-dvh" />;

  const parts = zonedParts(now);
  const prog = dayProgress(days.today);
  const current = cn2?.current ?? null;
  const next = cn2?.next ?? null;
  const studyToday = extra ? studyMinutesByDate(extra.sessions, extra.tasks, extra.comps, now).get(today) : undefined;
  const studyMin = studyToday ? Math.round(Object.values(studyToday).reduce((a, b) => a + b, 0)) : 0;
  const goal = settings?.dailyStudyGoalMinutes ?? 90;
  const best = extra ? bestSat(extra.sat) : null;
  const cppPct = extra ? cppPlanPercent(extra.cppP, extra.cppTotal) : 0;
  const allCompletions = new Map([...days.yesterday.completions, ...days.today.completions, ...days.tomorrow.completions]);
  const currentComp = current ? allCompletions.get(current.task.id) : undefined;
  const sessionForCurrent = session && current && session.taskId === current.task.id ? session : null;
  const plan = days.today.plan;

  const act = async (fn: (t: DailyTask) => Promise<unknown>, msg: string) => {
    if (!current) return;
    const real = await realizeTask(current.task as DailyTask);
    await fn(real);
    toast({ text: msg, kind: "success" });
  };

  return (
    <div className="px-4">
      {/* Шапка */}
      <header className="hero safe-top sticky top-0 z-30 -mx-4 px-5 pb-7 pt-3 rounded-b-[36px] shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[13px] font-semibold text-white/85 truncate" suppressHydrationWarning>
            {WEEKDAYS_RU[parts.weekday]}, {formatDateLong(today)} · {formatClock(now, false)}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <SyncBadge />
            <button onClick={() => setModeOpen(true)} className="h-9 pl-1.5 pr-3 rounded-full bg-white text-[#14123A] flex items-center gap-2 active:scale-95 transition-transform">
              <span className="h-6 w-6 rounded-full flex items-center justify-center text-[12px] font-black text-white" style={{ background: days.today.template?.color ?? "#5B52FF" }}>
                {days.today.template?.code.slice(0, 1) ?? "?"}
              </span>
              <span className="text-[13px] font-semibold max-w-[96px] truncate">{plan?.dayType && plan.dayType !== "normal" ? dayTypeLabel(plan.dayType) : "Режим"}</span>
            </button>
          </div>
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <div>
            <h1 className="text-[30px] leading-tight font-extrabold tracking-tight">{profile?.firstName ? `Привет, ${profile.firstName}!` : "Привет!"}</h1>
            <div className="text-[14px] text-white/85 mt-1">Я Лори. Давай учиться вместе</div>
          </div>
          <div className="-mb-3 shrink-0"><Lori mood={prog.total > 0 && prog.done === prog.total ? "cheer" : prog.done > 0 ? "proud" : "happy"} size={74} bodyOnly /></div>
        </div>
      </header>

      <div className="h-5" />
      {/* Текущее занятие */}
      <Card className="p-5 relative overflow-hidden">
        <div className="absolute -top-20 -right-20 h-48 w-48 rounded-full blur-3xl opacity-30" style={{ background: current ? categoryColor(current.task.category) : "#5B52FF" }} />
        {current ? (
          <div className="relative">
            <div className="flex items-center gap-4">
              <ProgressRing value={(now - current.start) / (current.end - current.start)} size={88} stroke={8} gradient={[categoryColor(current.task.category), "#3F33D6"]}>
                <div className="text-[17px] font-bold tabular leading-none">{formatDuration(current.end - now)}</div>
                <div className="text-[10px] text-muted mt-1 uppercase tracking-wider">осталось</div>
              </ProgressRing>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Сейчас</div>
                <div className="text-[18px] font-bold leading-snug mt-0.5 line-clamp-2">{current.task.title}</div>
                <div className="text-[13px] text-muted mt-1 tabular">
                  {minToHHMM(current.task.startMin)}–{minToHHMM(current.task.endMin)} · {CATEGORY_META[current.task.category as Category]?.label}
                </div>
                {currentComp && <div className="mt-1.5 text-[13px] font-semibold text-success">{currentComp.status === "done" ? "✓ Выполнено" : currentComp.status === "skipped" ? "Пропущено" : "Перенесено"}</div>}
              </div>
            </div>

            {sessionForCurrent ? (
              <SessionControls sessionId={sessionForCurrent.id} now={now} />
            ) : !currentComp && current.task.category !== "sleep" ? (
              <div className="mt-5 grid grid-cols-4 gap-2">
                {isStudyCategory(current.task.category) ? (
                  <ActionBtn
                    icon={<Play size={20} />}
                    label="Начать"
                    primary
                    onClick={async () => {
                      const real = await realizeTask(current.task as DailyTask);
                      await startTaskSession(real);
                      router.push("/focus");
                    }}
                  />
                ) : (
                  <ActionBtn icon={<Check size={20} />} label="Готово" primary onClick={() => act((t) => setTaskStatus(t, "done"), "Выполнено!")} />
                )}
                {isStudyCategory(current.task.category) && <ActionBtn icon={<Check size={20} />} label="Готово" onClick={() => act((t) => setTaskStatus(t, "done"), "Выполнено!")} />}
                <ActionBtn icon={<SkipForward size={20} />} label="Пропуск" onClick={() => act((t) => setTaskStatus(t, "skipped"), "Пропущено")} />
                <ActionBtn icon={<CornerUpRight size={20} />} label="+15 мин" onClick={() => act((t) => postponeTask(t, 15), "Перенесено на 15 минут")} />
                {!isStudyCategory(current.task.category) && <ActionBtn icon={<ChevronRight size={20} />} label="Ещё" onClick={() => setSheetTask(current.task as DailyTask)} />}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="relative py-2">
            <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Сейчас</div>
            <div className="text-[17px] font-semibold mt-1">Свободное время</div>
            <Link href="/schedule" className="text-[13px] text-accent font-semibold mt-1 inline-block">Настроить расписание →</Link>
          </div>
        )}
      </Card>

      {/* Активная сессия, не связанная с текущей задачей */}
      {session && !sessionForCurrent && (
        <Link href="/focus">
          <Card className="mt-3 p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
              <Timer size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] text-muted">{session.status === "running" ? "Идёт занятие" : "На паузе"}</div>
              <div className="font-semibold truncate">{session.title}</div>
            </div>
            <div className="text-[20px] font-bold tabular">{formatDuration(sessionElapsedMs(session, now))}</div>
          </Card>
        </Link>
      )}

      {/* Следующее занятие */}
      {next && (
        <button onClick={() => setSheetTask(next.task as DailyTask)} className="w-full mt-3 text-left">
          <Card className="p-4 flex items-center gap-3">
            <div className="h-10 w-1.5 rounded-full" style={{ background: categoryColor(next.task.category) }} />
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Далее · {minToHHMM(next.task.startMin)}</div>
              <div className="font-semibold truncate">{next.task.title}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-muted">через</div>
              <div className="text-[17px] font-bold tabular">{formatDuration(next.start - now, next.start - now >= 3_600_000)}</div>
            </div>
          </Card>
        </button>
      )}

      {/* Показатели дня */}
      <Card className="mt-3 p-4 grid grid-cols-3 divide-x divide-[var(--line)]">
        <Metric value={prog.percent / 100} label="План дня" text={`${prog.percent}%`} />
        <Metric value={prog.total ? prog.done / prog.total : 0} label="Задачи" text={`${prog.done}/${prog.total}`} gradient={["#34D399", "#10B981"]} />
        <Metric value={studyMin / goal} label="Учёба" text={`${studyMin} м`} gradient={["#22D3EE", "#3F33D6"]} />
      </Card>

      {/* Цели: только выбранные учеником направления */}
      <SectionTitle>Мои цели</SectionTitle>
      <div className="grid grid-cols-2 gap-3 -mt-1">
        {pick("ort") && (
          <Link href="/ort">
            <Card className="p-4 h-full">
              <div className="flex items-center justify-between">
                <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">ОРТ / ЖРТ</div>
                <SubjectIcon icon="🇰🇬" size={30} />
              </div>
              {ortDiag ? (
                <>
                  <div className="text-[28px] font-bold tabular leading-tight mt-1">
                    {ortDiag.scorePct ?? 0}
                    <span className="text-[14px] text-muted">%</span>
                  </div>
                  <Bar value={(ortDiag.scorePct ?? 0) / 100} color="#10B981" />
                </>
              ) : (
                <div className="text-[14px] font-semibold mt-2 leading-snug">Пройдите диагностику — 60 заданий</div>
              )}
            </Card>
          </Link>
        )}
        {pick("sat") && (
          <Link href="/study/sat">
            <Card className="p-4 h-full">
              <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">SAT</div>
              {best ? (
                <>
                  <div className="text-[28px] font-bold tabular leading-tight mt-1">
                    {best.total}
                    <span className="text-[14px] text-muted">/1600</span>
                  </div>
                  <Bar value={best.total / 1600} />
                </>
              ) : (
                <div className="text-[14px] font-semibold mt-2 leading-snug">Пройдите пробный тест</div>
              )}
            </Card>
          </Link>
        )}
        {pick("cpp") && (
          <Link href="/study/cpp">
            <Card className="p-4 h-full">
              <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">C++</div>
              <div className="text-[28px] font-bold tabular leading-tight mt-1">
                {cppPct}
                <span className="text-[14px] text-muted">%</span>
              </div>
              <Bar value={cppPct / 100} color="#3F33D6" />
            </Card>
          </Link>
        )}
        <Link href="/study" className={cn(goalCount % 2 === 0 && "col-span-2")}>
          <Card className="p-4 h-full flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Обучение</div>
              <div className="text-[14px] font-semibold mt-1 leading-snug">Уроки и тесты по моим предметам</div>
            </div>
            <ChevronRight className="text-muted shrink-0" size={18} />
          </Card>
        </Link>
      </div>

      <SectionTitle
        action={
          <button onClick={() => setAddOpen(true)} className="text-accent text-[14px] font-semibold flex items-center gap-1">
            <Plus size={16} /> Задача
          </button>
        }
      >
        Расписание дня{days.today.template ? ` · ${days.today.template.code}` : ""}
      </SectionTitle>
      {days.today.tasks.length === 0 ? (
        <Card className="p-5 text-center">
          <div className="text-[15px] font-semibold">На сегодня задач нет</div>
          <div className="text-[13px] text-muted mt-1">Добавьте свои занятия и дела — они появятся здесь и в уведомлениях.</div>
          <button onClick={() => setAddOpen(true)} className="mt-3 h-10 px-4 rounded-full bg-accent-soft text-accent text-[14px] font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-transform">
            <Plus size={16} /> Добавить задачу
          </button>
        </Card>
      ) : (
        <Timeline date={today} tasks={days.today.tasks} completions={days.today.completions} now={now} onTap={setSheetTask} />
      )}

      <SectionTitle>Мой чек-лист</SectionTitle>
      <Checklist date={today} template={days.today.template} dayType={plan?.dayType ?? "normal"} />

      <SectionTitle>Дневник дня</SectionTitle>
      <DayJournal date={today} plan={plan} />

      <div className="h-6" />
      <TaskSheet task={sheetTask} completion={sheetTask ? allCompletions.get(sheetTask.id) : undefined} onClose={() => setSheetTask(null)} />
      <ModeSheet open={modeOpen} onClose={() => setModeOpen(false)} date={today} plan={plan} currentTemplateId={days.today.template?.id} />
      <AddTaskSheet open={addOpen} onClose={() => setAddOpen(false)} date={today} />
    </div>
  );
}

function dayTypeLabel(t: string) {
  return t === "rest" ? "Отдых" : t === "sick" ? "Болезнь" : t === "holiday" ? "Выходной" : "Режим";
}

function ActionBtn({ icon, label, onClick, primary }: { icon: React.ReactNode; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-1 h-[64px] rounded-2xl text-[11px] font-semibold",
        primary ? "bg-gradient-to-br from-[#5B52FF] to-[#3F33D6] text-white" : "bg-card-2 hairline text-fg",
      )}
    >
      {icon}
      {label}
    </motion.button>
  );
}

function SessionControls({ sessionId, now }: { sessionId: string; now: number }) {
  const s = useLiveQuery(() => db().studySession.get(sessionId), [sessionId]);
  const toast = useToast();
  if (!s) return null;
  const elapsed = sessionElapsedMs(s, now);
  return (
    <div className="mt-5">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[13px] text-muted">{s.status === "running" ? "Таймер занятия" : "Пауза"}</div>
        <div className="text-[24px] font-bold tabular">{formatDuration(elapsed, true)}</div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {s.status === "running" ? (
          <ActionBtn icon={<Pause size={20} />} label="Пауза" onClick={() => pauseSession(s.id)} />
        ) : (
          <ActionBtn icon={<Play size={20} />} label="Продолжить" primary onClick={() => resumeSession(s.id)} />
        )}
        <ActionBtn
          icon={<Square size={18} />}
          label="Завершить"
          onClick={async () => {
            await finishSession(s.id, { markTaskDone: true });
            toast({ text: `Занятие завершено: ${formatMinutesHuman(elapsed / 60000)}`, kind: "success" });
          }}
        />
        <Link href="/focus" className="flex flex-col items-center justify-center gap-1 h-[64px] rounded-2xl text-[11px] font-semibold bg-card-2 hairline">
          <Timer size={20} />
          Фокус
        </Link>
      </div>
    </div>
  );
}

function Metric({ value, label, text, gradient }: { value: number; label: string; text: string; gradient?: [string, string] }) {
  return (
    <div className="flex flex-col items-center">
      <ProgressRing value={value} size={60} stroke={6} gradient={gradient}>
        <div className="text-[13px] font-bold tabular">{text}</div>
      </ProgressRing>
      <div className="text-[12px] text-muted mt-1.5">{label}</div>
    </div>
  );
}

function Bar({ value, color = "#5B52FF" }: { value: number; color?: string }) {
  return (
    <div className="mt-2 h-1.5 rounded-full bg-[var(--ring-track)] overflow-hidden">
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value * 100)}%` }} />
    </div>
  );
}

function SyncBadge() {
  const s = useSyncState();
  const Icon = !s.online ? CloudOff : s.syncing ? RefreshCw : Cloud;
  const label = !s.online ? "Офлайн" : s.error ? "Ошибка синхронизации" : s.pending ? `${s.pending} в очереди` : "Синхронизировано";
  return (
    <Link href="/settings#sync" aria-label={label} title={label} className={cn("h-9 w-9 rounded-full bg-card hairline flex items-center justify-center", s.error ? "text-danger" : !s.online || s.pending ? "text-warning" : "text-muted")}>
      <Icon size={16} className={s.syncing ? "animate-spin" : ""} />
    </Link>
  );
}
