/**
 * Воскресный отчёт недели. Строится только из реальных записей: время, уроки, тесты, ошибки, слова, дисциплина.
 * Если данных нет — поле пустое (null), а не «0%» или выдуманная оценка.
 */
import { SUBJECTS, lessonById } from "./catalog";
import { skillViews, subjectProgress, weakSkills, type LessonProgressLike, type SkillRow } from "./progress";
import { studyMinutesByDate, type Subject } from "../metrics";
import { addDays, rangeKeys } from "../time";
import type { AssessmentAttempt, DailyTask, ErrorEntry, SATResult, StudySession, TaskCompletion, VocabularyReview, VocabularyWord } from "../types";
import type { SubjectId } from "./types";

export interface ReportInput {
  weekStart: string;
  now: number;
  sessions: StudySession[];
  tasks: DailyTask[];
  completions: TaskCompletion[];
  lessons: (LessonProgressLike & { subject: string; passedAt: number | null })[];
  attempts: AssessmentAttempt[];
  errors: ErrorEntry[];
  words: VocabularyWord[];
  reviews: VocabularyReview[];
  skills: SkillRow[];
  sat: SATResult[];
  /** Процент выполнения плана по датам (null — день не учитывается). */
  planPct: Map<string, number | null>;
}

export interface SubjectReport {
  id: SubjectId;
  title: string;
  minutes: number;
  lessonsPassed: string[];
  attempts: number;
  avgScore: number | null;
  bestScore: number | null;
  errorsNew: number;
  errorsFixed: number;
  progressPct: number;
  current: string | null;
  weak: string[];
  untested: string[];
}

export interface WeeklyReportData {
  version: 1;
  weekStart: string;
  weekEnd: string;
  totalMinutes: number;
  minutesByGroup: Partial<Record<Subject, number>>;
  subjects: SubjectReport[];
  cppMinutes: number;
  vocab: { added: number; reviews: number; learned: number; due: number };
  errors: { open: number; overdue: number; fixedThisWeek: number };
  discipline: { avgPlanPct: number | null; daysCounted: number };
  sat: { date: string; total: number; math: number; rw: number; kind: string }[];
  recommendations: string[];
}

const DAY = 86_400_000;
const msOf = (key: string) => Date.parse(`${key}T00:00:00+06:00`);

export function buildWeeklyReport(inp: ReportInput): WeeklyReportData {
  const weekEnd = addDays(inp.weekStart, 6);
  const days = rangeKeys(inp.weekStart, weekEnd);
  const from = msOf(inp.weekStart);
  const to = msOf(weekEnd) + DAY;
  const inWeek = (d: string) => d >= inp.weekStart && d <= weekEnd;
  const inWeekMs = (t: number | null | undefined) => !!t && t >= from && t < to;

  const study = studyMinutesByDate(inp.sessions, inp.tasks, inp.completions, inp.now);
  const minutesByGroup: Partial<Record<Subject, number>> = {};
  for (const d of days) {
    const r = study.get(d);
    if (!r) continue;
    for (const [k, v] of Object.entries(r) as [Subject, number][]) minutesByGroup[k] = (minutesByGroup[k] ?? 0) + v;
  }
  for (const k of Object.keys(minutesByGroup) as Subject[]) minutesByGroup[k] = Math.round(minutesByGroup[k]!);
  const totalMinutes = Object.values(minutesByGroup).reduce((a, b) => a + (b ?? 0), 0);

  const subjects: SubjectReport[] = SUBJECTS.map((s) => {
    const lessons = inp.lessons.filter((l) => l.subject === s.id && !l.deletedAt);
    const passed = lessons.filter((l) => l.status === "passed" && inWeekMs(l.passedAt));
    const atts = inp.attempts.filter((a) => a.subject === s.id && inWeek(a.date) && a.total > 0);
    const errs = inp.errors.filter((e) => e.subject === s.id && !e.deletedAt);
    const prog = subjectProgress(s.id, lessons);
    const views = skillViews(s.id, inp.skills);
    return {
      id: s.id,
      title: s.titleRu,
      minutes: minutesByGroup[s.id as Subject] ?? 0,
      lessonsPassed: passed.map((l) => lessonById(l.lessonId)?.lesson.title ?? l.lessonId),
      attempts: atts.length,
      avgScore: atts.length ? Math.round(atts.reduce((a, x) => a + x.scorePct, 0) / atts.length) : null,
      bestScore: atts.length ? Math.max(...atts.map((a) => a.scorePct)) : null,
      errorsNew: errs.filter((e) => inWeek(e.date)).length,
      errorsFixed: errs.filter((e) => inWeekMs(e.fixedAt)).length,
      progressPct: prog.pct,
      current: prog.current?.lesson.title ?? null,
      weak: weakSkills(views).map((v) => v.label),
      untested: views.filter((v) => v.pct === null).map((v) => v.label),
    };
  });

  const words = inp.words.filter((w) => !w.deletedAt);
  const passedThisWeek = new Set(inp.lessons.filter((l) => !l.deletedAt && l.status === "passed" && inWeekMs(l.passedAt)).map((l) => l.lessonId));
  const reviews = inp.reviews.filter((r) => !r.deletedAt && inWeek(r.date));
  const openErrors = inp.errors.filter((e) => !e.deletedAt && e.status !== "fixed");
  const pcts = days.map((d) => inp.planPct.get(d)).filter((v): v is number => typeof v === "number");

  const sat = inp.sat
    .filter((r) => !r.deletedAt && inWeek(r.date))
    .map((r) => ({ date: r.date, total: r.total, math: r.math, rw: r.rw, kind: r.kind }));

  const rec: string[] = [];
  for (const s of subjects) {
    if (s.current) rec.push(`${s.title}: следующий урок — «${s.current}».`);
    if (s.weak.length) rec.push(`${s.title}: повторить навыки — ${s.weak.join(", ")}.`);
    if (s.minutes === 0) rec.push(`${s.title}: на этой неделе занятий не было — запланируйте хотя бы 2 урока.`);
  }
  const overdue = openErrors.filter((e) => (e.nextReviewAt ?? 0) <= inp.now).length;
  if (overdue) rec.push(`Журнал ошибок: ${overdue} ошибок ждут повторения.`);
  const due = words.filter((w) => w.dueAt <= inp.now).length;
  if (due) rec.push(`Словарь: ${due} слов к повторению.`);

  return {
    version: 1,
    weekStart: inp.weekStart,
    weekEnd,
    totalMinutes,
    minutesByGroup,
    subjects,
    cppMinutes: minutesByGroup.cpp ?? 0,
    vocab: {
      // Слова добавляются в словарь при зачёте урока — считаем слова уроков, пройденных на этой неделе.
      added: words.filter((w) => w.lessonId && passedThisWeek.has(w.lessonId)).length,
      reviews: reviews.length,
      learned: words.filter((w) => inWeekMs(w.learnedAt)).length,
      due,
    },
    errors: { open: openErrors.length, overdue, fixedThisWeek: inp.errors.filter((e) => !e.deletedAt && inWeekMs(e.fixedAt)).length },
    discipline: { avgPlanPct: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null, daysCounted: pcts.length },
    sat,
    recommendations: rec,
  };
}

/** Плоские строки для CSV. */
export function reportCsvRows(r: WeeklyReportData): Record<string, unknown>[] {
  return r.subjects.map((s) => ({
    week_start: r.weekStart,
    week_end: r.weekEnd,
    subject: s.title,
    minutes: s.minutes,
    lessons_passed: s.lessonsPassed.length,
    lessons: s.lessonsPassed.join("; "),
    tests: s.attempts,
    avg_score: s.avgScore ?? "",
    best_score: s.bestScore ?? "",
    errors_new: s.errorsNew,
    errors_fixed: s.errorsFixed,
    program_progress_pct: s.progressPct,
    current_lesson: s.current ?? "",
    weak_skills: s.weak.join("; "),
    untested_skills: s.untested.join("; "),
  }));
}
