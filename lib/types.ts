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
  lessonId?: string | null;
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

export type ErrorStatus = "open" | "reviewing" | "fixed";

/** Запись единого журнала ошибок (SAT-ошибки: section = math | rw). */
export interface ErrorEntry extends BaseRecord {
  date: string;
  subject: string;
  section: "math" | "rw" | null;
  topicId: string | null;
  topicName: string | null;
  lessonId: string | null;
  exerciseId: string | null;
  question: string;
  myAnswer: string | null;
  correctAnswer: string | null;
  reason: string;
  explanation: string | null;
  difficulty: string | null;
  status: ErrorStatus;
  stage: number;
  nextReviewAt: number | null;
  occurrences: number;
  fixedAt: number | null;
  reviewed: boolean;
}

/** @deprecated оставлено для совместимости импорта — используйте ErrorEntry. */
export type SATError = ErrorEntry;

export type WordLang = "en" | "tr" | "zh" | "math";

export interface VocabularyWord extends BaseRecord {
  language: WordLang;
  category: string;
  word: string;
  definition: string;
  translation: string | null;
  translationKy: string | null;
  pinyin: string | null;
  example: string | null;
  exampleTranslation: string | null;
  favorite: boolean;
  source: "starter" | "lesson" | "manual";
  lessonId: string | null;
  lastReviewedAt: number | null;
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
  mode: string | null;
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

export interface LessonProgress extends BaseRecord {
  lessonId: string;
  subject: string;
  status: "not_started" | "learning" | "passed";
  method: "lesson" | "test_out" | "diagnostic" | null;
  sections: string[];
  bestScore: number | null;
  lastScore: number | null;
  attempts: number;
  passedAt: number | null;
  timeSpentSec: number;
  lastActivityDate: string | null;
  homeworkDone: boolean;
  notes: string | null;
}

export interface AnswerRecord {
  /** id задания */
  e: string;
  /** ответ пользователя (строкой) */
  a: string;
  /** верно / неверно / null — открытый ответ без автопроверки */
  c: boolean | null;
}

export interface AssessmentAttempt extends BaseRecord {
  assessmentId: string;
  subject: string;
  kind: string;
  lessonId: string | null;
  date: string;
  startedAt: number;
  finishedAt: number;
  durationSec: number;
  total: number;
  correct: number;
  scorePct: number;
  passed: boolean;
  answers: AnswerRecord[];
}

export interface ExerciseAttempt extends BaseRecord {
  attemptId: string | null;
  exerciseId: string;
  lessonId: string | null;
  subject: string;
  skill: string | null;
  kind: string;
  context: "quiz" | "practice" | "review" | "bank" | "assessment";
  answer: string;
  correct: boolean;
  date: string;
  at: number;
  durationSec: number | null;
}

export interface SkillProgress extends BaseRecord {
  subject: string;
  skill: string;
  correct: number;
  total: number;
  recent: boolean[];
  lastAssessedAt: number | null;
}

export interface WeeklyReport extends BaseRecord {
  weekStart: string;
  weekEnd: string;
  generatedAt: number;
  finalized: boolean;
  data: unknown;
}

export interface LearningSettings extends BaseRecord {
  explainLang: "ru" | "ky";
  ttsRate: number;
  showPinyin: boolean;
  dailyNewWords: number;
  /** { english: true, turkish: true, chinese: true, math: true, cpp: true, vocab: true, report: true } */
  subjectNotify: Record<string, boolean>;
  /** Уровни, определённые диагностикой: { english: "B1", math: "..." } */
  levels: Record<string, string>;
}

/* ---------- ОРТ ---------- */

export interface StudentProfile extends BaseRecord {
  firstName: string;
  lastName: string;
  birthDate: string | null;
  school: string;
  grade: string;
  email: string;
  /** Направления подготовки: "sat", "ort". */
  directions: string[];
  uiLang: "ru" | "ky";
  explainLang: "ru" | "ky";
  taskLang: "ru" | "ky";
  /** Выбранные предметные тесты ОРТ (id направлений kind = subject). */
  ortSubjects: string[];
  /** Предметы для изучения (см. lib/starter.ts). ["*"] — выбор не сделан, показываются все. */
  studySubjects: string[];
}

export interface OrtAttemptRecord extends BaseRecord {
  testId: string;
  kind: string;
  subjectId: string | null;
  lang: string;
  status: "in_progress" | "finished";
  questionIds: { id: string; lang: string; p: number }[];
  answers: import("./ort/types").OrtAnswer[];
  startedAt: number;
  deadlineAt: number | null;
  finishedAt: number | null;
  durationSec: number | null;
  total: number;
  correct: number;
  scorePct: number | null;
  report: import("./ort/types").OrtReport | null;
  review: import("./ort/types").OrtReviewItem[] | null;
}

export interface OrtPracticeRecord extends BaseRecord {
  topicId: string;
  lessonId: string | null;
  itemId: string;
  correct: boolean;
  difficulty: number;
  hintUsed: boolean;
  attempt: number;
  at: number;
  date: string;
}

export interface TopicMasteryRecord extends BaseRecord {
  topicId: string;
  subjectId: string;
  mastery: number;
  evidence: number;
  status: string;
  lastSuccessAt: number | null;
  lastActivityAt: number | null;
  reviewStage: number;
  nextReviewAt: number | null;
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
  errorJournal: ErrorEntry;
  vocabularyWord: VocabularyWord;
  vocabularyReview: VocabularyReview;
  cppTopic: CppTopic;
  cppProgress: CppProgress;
  habit: Habit;
  habitLog: HabitLog;
  lessonProgress: LessonProgress;
  assessmentAttempt: AssessmentAttempt;
  exerciseAttempt: ExerciseAttempt;
  skillProgress: SkillProgress;
  weeklyReport: WeeklyReport;
  learningSettings: LearningSettings;
  settings: Settings;
  studentProfile: StudentProfile;
  ortAttempt: OrtAttemptRecord;
  ortPractice: OrtPracticeRecord;
  topicMastery: TopicMasteryRecord;
}
