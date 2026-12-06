import type { BaseRecord } from "./entities";

export interface ScheduleTemplate extends BaseRecord {
  code: string;
  name: string;
  description: string;
  color: string;
  hasSchool: boolean;
  hasWork: boolean;
  isWeekend: boolean;
  sortOrder: number;
}

export interface ScheduleItem extends BaseRecord {
  templateId: string;
  title: string;
  startMin: number;
  endMin: number;
  category: string;
  notify: boolean;
  sortOrder: number;
}

export type DayType = "normal" | "rest" | "sick" | "holiday";

export interface DailyPlan extends BaseRecord {
  date: string;
  templateId: string | null;
  templateName: string;
  templateCode: string;
  dayType: DayType;
  materialized: boolean;
  wakeTime: string | null;
  bedTime: string | null;
  socialMinutes: number | null;
  note: string | null;
}

export interface DailyTask extends BaseRecord {
  planId: string;
  date: string;
  title: string;
  startMin: number;
  endMin: number;
  category: string;
  notify: boolean;
  sortOrder: number;
  source: "template" | "manual" | "carry";
  scheduleItemId: string | null;
}

export type CompletionStatus = "done" | "skipped" | "postponed";

export interface TaskCompletion extends BaseRecord {
  taskId: string;
  date: string;
  status: CompletionStatus;
  at: number;
  actualMinutes: number | null;
  postponedTo: string | null;
  note: string | null;
}

export type SessionStatus = "running" | "paused" | "completed" | "cancelled";

export interface StudySession extends BaseRecord {
  subject: string;
  title: string;
  mode: "focus" | "task" | "manual";
  taskId: string | null;
  topicId: string | null;
  status: SessionStatus;
  startedAt: number;
  endedAt: number | null;
  lastResumedAt: number | null;
  accumulatedMs: number;
  plannedMinutes: number | null;
  date: string;
  questionsAttempted: number | null;
  questionsCorrect: number | null;
  notes: string | null;
}

export interface SATResult extends BaseRecord {
  date: string;
  kind: "diagnostic" | "practice" | "official";
  math: number;
  rw: number;
  total: number;
  source: string | null;
  notes: string | null;
}

export interface SATTopic extends BaseRecord {
  section: "math" | "rw";
  domain: string;
  name: string;
  status: "not_started" | "learning" | "learned";
  mastery: number;
  notes: string | null;
  sortOrder: number;
}

export interface SATError extends BaseRecord {
  date: string;
  section: "math" | "rw";
  topicId: string | null;
  question: string;
  myAnswer: string | null;
  correctAnswer: string | null;
  reason: string;
  explanation: string | null;
  reviewed: boolean;
}

export interface VocabularyWord extends BaseRecord {
  word: string;
  definition: string;
  translation: string | null;
  example: string | null;
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
  learnedAt: number | null;
}

export interface VocabularyReview extends BaseRecord {
  wordId: string;
  grade: number;
  reviewedAt: number;
  date: string;
  intervalAfter: number;
}

export interface CppTopic extends BaseRecord {
  slug: string;
  sortOrder: number;
  title: string;
}

export interface CppProgress extends BaseRecord {
  topicId: string;
  status: "not_started" | "learning" | "passed";
  theoryDone: boolean;
  notebookDone: boolean;
  practiceDone: number[];
  testScore: number | null;
  testAttempts: number;
  passedAt: number | null;
  verification: string | null;
  notes: string | null;
  source: "initial" | "app";
}

export interface Habit extends BaseRecord {
  key: string;
  title: string;
  appliesTo: "all" | "school" | "work" | "weekend" | "weekday";
  sortOrder: number;
  active: boolean;
}

export interface HabitLog extends BaseRecord {
  habitId: string;
  date: string;
  status: "done" | "missed" | "excused";
}

export interface Settings extends BaseRecord {
  wakeTime: string;
  bedTime: string;
  theme: "dark" | "light" | "system";
  notificationsEnabled: boolean;
  notifyLeadMinutes: number;
  notifyAtStart: boolean;
  soundEnabled: boolean;
  satExamDate: string | null;
  satTargetScore: number;
  cppGoal: string;
  dailyStudyGoalMinutes: number;
  /** { "0": templateId, ..., "6": templateId } — 0 = воскресенье */
  weekdayModes: Record<string, string>;
}

export interface EntityTypes {
  scheduleTemplate: ScheduleTemplate;
  scheduleItem: ScheduleItem;
  dailyPlan: DailyPlan;
  dailyTask: DailyTask;
  taskCompletion: TaskCompletion;
  studySession: StudySession;
  satResult: SATResult;
  satTopic: SATTopic;
  satError: SATError;
  vocabularyWord: VocabularyWord;
  vocabularyReview: VocabularyReview;
  cppTopic: CppTopic;
  cppProgress: CppProgress;
  habit: Habit;
  habitLog: HabitLog;
  settings: Settings;
}
