/** Расчёт метрик (учебное время, продуктивность, прогресс) — общий для «Сегодня» и «Статистики». */
import { CATEGORY_META, type Category } from "./defaults";
import { spanMinutes, MIN_MS } from "./time";
import type { CppProgress, DailyTask, SATResult, StudySession, TaskCompletion } from "./types";
import { CPP_LEVELS } from "./cpp-curriculum";

export type Subject = "math" | "english" | "turkish" | "chinese" | "cpp" | "vocab" | "review" | "homework" | "other";
export const SUBJECT_GROUPS: Subject[] = ["math", "english", "turkish", "chinese", "cpp", "vocab", "review", "homework", "other"];
export const SUBJECT_GROUP_META: Record<Subject, { label: string; color: string }> = {
  math: { label: "Математика", color: "#6366F1" },
  english: { label: "English", color: "#22D3EE" },
  turkish: { label: "Турецкий", color: "#F43F5E" },
  chinese: { label: "Китайский", color: "#F59E0B" },
  cpp: { label: "C++", color: "#8B5CF6" },
  vocab: { label: "Слова", color: "#C084FC" },
  review: { label: "Повторение", color: "#818CF8" },
  homework: { label: "Школа (ДЗ)", color: "#3B82F6" },
  other: { label: "Другое", color: "#64748B" },
};

/** Учебное направление. SAT не дублирует предметы: SAT Math → математика, SAT R&W и SAT-слова → English. */
export function subjectGroup(subject: string): Subject {
  if (subject === "sat" || subject === "sat_math" || subject === "math") return "math";
  if (subject === "sat_rw" || subject === "sat_vocab" || subject === "english") return "english";
  if (subject === "turkish" || subject === "chinese" || subject === "cpp" || subject === "vocab" || subject === "review" || subject === "homework") return subject;
  return "other";
}

const emptyGroups = (): Record<Subject, number> => ({ math: 0, english: 0, turkish: 0, chinese: 0, cpp: 0, vocab: 0, review: 0, homework: 0, other: 0 });

export function sessionMinutes(s: StudySession, now: number): number {
  if (s.deletedAt || s.status === "cancelled") return 0;
  const ms = s.accumulatedMs + (s.status === "running" && s.lastResumedAt ? Math.max(0, now - s.lastResumedAt) : 0);
  return ms / MIN_MS;
}

/** Учебные минуты по дням и предметам. Выполненные учебные задачи без таймера учитываются по плану. */
export function studyMinutesByDate(
  sessions: StudySession[],
  tasks: DailyTask[],
  completions: TaskCompletion[],
  now: number,
): Map<string, Record<Subject, number>> {
  const out = new Map<string, Record<Subject, number>>();
  const add = (date: string, subj: Subject, min: number) => {
    const r = out.get(date) ?? emptyGroups();
    r[subj] += min;
    out.set(date, r);
  };
  const tasksWithSession = new Set<string>();
  for (const s of sessions) {
    const m = sessionMinutes(s, now);
    if (m <= 0) continue;
    if (s.taskId) tasksWithSession.add(s.taskId);
    add(s.date, subjectGroup(s.subject), m);
  }
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  for (const c of completions) {
    if (c.deletedAt || c.status !== "done" || tasksWithSession.has(c.taskId)) continue;
    const t = taskById.get(c.taskId);
    if (!t) continue;
    const study = CATEGORY_META[t.category as Category]?.study;
    if (!study) continue;
    add(c.date, subjectGroup(study), c.actualMinutes ?? spanMinutes(t.startMin, t.endMin));
  }
  return out;
}

/** Продуктивное время: выполненные продуктивные задачи + фокус-сессии вне задач. */
export function productiveMinutesByDate(sessions: StudySession[], tasks: DailyTask[], completions: TaskCompletion[], now: number) {
  const out = new Map<string, number>();
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  for (const c of completions) {
    if (c.deletedAt || c.status !== "done") continue;
    const t = taskById.get(c.taskId);
    if (!t || !CATEGORY_META[t.category as Category]?.productive) continue;
    out.set(c.date, (out.get(c.date) ?? 0) + (c.actualMinutes ?? spanMinutes(t.startMin, t.endMin)));
  }
  for (const s of sessions) {
    if (s.taskId) continue;
    const m = sessionMinutes(s, now);
    if (m > 0) out.set(s.date, (out.get(s.date) ?? 0) + m);
  }
  return out;
}

export function bestSat(results: SATResult[]) {
  const live = results.filter((r) => !r.deletedAt);
  if (!live.length) return null;
  return live.reduce((b, r) => (r.total > b.total ? r : b));
}

export function latestSat(results: SATResult[]) {
  const live = results.filter((r) => !r.deletedAt).sort((a, b) => (a.date < b.date ? 1 : -1));
  return live[0] ?? null;
}

export function cppPlanPercent(progress: CppProgress[], totalTopics: number) {
  const passed = progress.filter((p) => !p.deletedAt && p.status === "passed").length;
  return totalTopics ? Math.round((passed / totalTopics) * 100) : 0;
}

/** Уровень — самый высокий, для которого подтверждены все темы по порядку. */
export function cppLevel(passedOrders: Set<number>) {
  let level = CPP_LEVELS[0];
  for (const l of CPP_LEVELS) {
    let ok = true;
    for (let i = 1; i <= l.need; i++) if (!passedOrders.has(i)) ok = false;
    if (ok) level = l;
  }
  const idx = CPP_LEVELS.indexOf(level);
  const next = CPP_LEVELS[idx + 1] ?? null;
  return { level, next };
}
