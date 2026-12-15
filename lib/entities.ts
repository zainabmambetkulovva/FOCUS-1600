/**
 * Описание синхронизируемых сущностей. Общий модуль для клиента и сервера:
 * сервер по нему валидирует входящие изменения, клиент — хранит таблицы IndexedDB.
 * Порядок в ENTITY_ORDER учитывает внешние ключи (родители раньше детей).
 */
export type FieldType = "string" | "int" | "float" | "bool" | "date" | "json";

export interface FieldSpec {
  type: FieldType;
  nullable?: boolean;
  max?: number;
  /** Значение по умолчанию, если поле не прислано (старые версии клиента). */
  def?: unknown;
}

const withDef = (spec: FieldSpec, def: unknown): FieldSpec => ({ ...spec, def });

const s = (max = 500, nullable = false): FieldSpec => ({ type: "string", max, nullable });
const sn = (max = 500): FieldSpec => s(max, true);
const i = (nullable = false): FieldSpec => ({ type: "int", nullable });
const b = (): FieldSpec => ({ type: "bool" });
const d = (nullable = false): FieldSpec => ({ type: "date", nullable });
const f = (): FieldSpec => ({ type: "float" });
const j = (): FieldSpec => ({ type: "json" });

export const ENTITY_SPECS = {
  scheduleTemplate: {
    model: "scheduleTemplate",
    fields: {
      code: s(20), name: s(120), description: s(500), color: s(20),
      hasSchool: b(), hasWork: b(), isWeekend: b(), sortOrder: i(),
    },
  },
  scheduleItem: {
    model: "scheduleItem",
    fields: {
      templateId: s(100), title: s(200), startMin: i(), endMin: i(), category: s(40), notify: b(), sortOrder: i(),
    },
  },
  dailyPlan: {
    model: "dailyPlan",
    fields: {
      date: s(10), templateId: sn(100), templateName: s(120), templateCode: s(20), dayType: s(20),
      materialized: b(), wakeTime: sn(5), bedTime: sn(5), socialMinutes: i(true), note: sn(2000),
    },
  },
  dailyTask: {
    model: "dailyTask",
    fields: {
      planId: s(150), date: s(10), title: s(200), startMin: i(), endMin: i(), category: s(40),
      notify: b(), sortOrder: i(), source: s(20), scheduleItemId: sn(100),
    },
  },
  taskCompletion: {
    model: "taskCompletion",
    fields: {
      taskId: s(200), date: s(10), status: s(20), at: d(), actualMinutes: i(true), postponedTo: sn(40), note: sn(1000),
    },
  },
  studySession: {
    model: "studySession",
    fields: {
      subject: s(30), title: s(200), mode: s(20), taskId: sn(200), topicId: sn(100), lessonId: sn(100), status: s(20),
      startedAt: d(), endedAt: d(true), lastResumedAt: d(true), accumulatedMs: i(), plannedMinutes: i(true),
      date: s(10), questionsAttempted: i(true), questionsCorrect: i(true), notes: sn(2000),
    },
  },
  satResult: {
    model: "sATResult",
    fields: {
      date: s(10), kind: s(20), math: i(), rw: i(), total: i(), source: sn(200), notes: sn(2000),
    },
  },
  satTopic: {
    model: "sATTopic",
    fields: {
      section: s(10), domain: s(100), name: s(200), status: s(20), mastery: i(), notes: sn(4000), sortOrder: i(),
    },
  },
  errorJournal: {
    model: "errorJournal",
    fields: {
      date: s(10), subject: withDef(s(20), "math"), section: sn(10), topicId: sn(100), topicName: sn(200), lessonId: sn(100), exerciseId: sn(200),
      question: s(4000), myAnswer: sn(1000), correctAnswer: sn(1000), reason: s(30), explanation: sn(4000),
      difficulty: sn(10), status: withDef(s(20), "open"), stage: withDef(i(), 0), nextReviewAt: d(true),
      occurrences: withDef(i(), 1), fixedAt: d(true), reviewed: withDef(b(), false),
    },
  },
  vocabularyWord: {
    model: "vocabularyWord",
    fields: {
      language: withDef(s(10), "en"), category: withDef(s(40), "general"), word: s(300), definition: s(1000), translation: sn(300),
      translationKy: sn(300), pinyin: sn(200), example: sn(1000), exampleTranslation: sn(1000), favorite: withDef(b(), false),
      source: withDef(s(20), "manual"), lessonId: sn(100),
      lastReviewedAt: d(true), ease: f(), intervalDays: i(), reps: i(), lapses: i(), dueAt: d(), learnedAt: d(true),
    },
  },
  vocabularyReview: {
    model: "vocabularyReview",
    fields: { wordId: s(100), grade: i(), mode: sn(30), reviewedAt: d(), date: s(10), intervalAfter: i() },
  },
  cppTopic: {
    model: "cppTopic",
    fields: { slug: s(60), sortOrder: i(), title: s(120) },
  },
  cppProgress: {
    model: "cppProgress",
    fields: {
      topicId: s(100), status: s(20), theoryDone: b(), notebookDone: b(), practiceDone: j(),
      testScore: i(true), testAttempts: i(), passedAt: d(true), verification: sn(2000), notes: sn(10000), source: s(20),
    },
  },
  lessonProgress: {
    model: "lessonProgress",
    fields: {
      lessonId: s(100), subject: s(20), status: s(20), method: sn(20), sections: j(), bestScore: i(true), lastScore: i(true),
      attempts: i(), passedAt: d(true), timeSpentSec: i(), lastActivityDate: sn(10), homeworkDone: b(), notes: sn(10000),
    },
  },
  assessmentAttempt: {
    model: "assessmentAttempt",
    fields: {
      assessmentId: s(120), subject: s(20), kind: s(20), lessonId: sn(100), date: s(10), startedAt: d(), finishedAt: d(),
      durationSec: i(), total: i(), correct: i(), scorePct: i(), passed: b(), answers: j(),
    },
  },
  exerciseAttempt: {
    model: "exerciseAttempt",
    fields: {
      attemptId: sn(200), exerciseId: s(200), lessonId: sn(100), subject: s(20), skill: sn(30), kind: s(20), context: s(20),
      answer: s(2000), correct: b(), date: s(10), at: d(), durationSec: i(true),
    },
  },
  skillProgress: {
    model: "skillProgress",
    fields: { subject: s(20), skill: s(30), correct: i(), total: i(), recent: j(), lastAssessedAt: d(true) },
  },
  weeklyReport: {
    model: "weeklyReport",
    fields: { weekStart: s(10), weekEnd: s(10), generatedAt: d(), finalized: b(), data: j() },
  },
  learningSettings: {
    model: "learningSettings",
    fields: {
      explainLang: s(5), ttsRate: f(), showPinyin: b(), dailyNewWords: i(), subjectNotify: j(), levels: j(),
    },
  },
  habit: {
    model: "habit",
    fields: { key: s(60), title: s(200), appliesTo: s(20), sortOrder: i(), active: b() },
  },
  habitLog: {
    model: "habitLog",
    fields: { habitId: s(100), date: s(10), status: s(20) },
  },
  studentProfile: {
    model: "studentProfile",
    fields: {
      firstName: s(80), lastName: s(80), birthDate: sn(10), school: s(200), grade: s(20), email: s(200),
      directions: j(), uiLang: s(5), explainLang: s(5), taskLang: s(5), ortSubjects: j(),
      studySubjects: { type: "json", def: ["*"] },
    },
  },
  ortAttempt: {
    model: "ortAttempt",
    /** Пишет только сервер (проверка ответов на сервере): операции клиента отклоняются. */
    serverOnly: true,
    fields: {
      testId: s(120), kind: s(30), subjectId: sn(80), lang: s(5), status: s(20), questionIds: j(), answers: j(),
      startedAt: d(), deadlineAt: d(true), finishedAt: d(true), durationSec: i(true), total: i(), correct: i(),
      scorePct: i(true), report: j(), review: j(),
    },
  },
  ortPractice: {
    model: "ortPractice",
    fields: {
      topicId: s(80), lessonId: sn(80), itemId: s(120), correct: b(), difficulty: i(), hintUsed: b(), attempt: i(), at: d(), date: s(10),
    },
  },
  topicMastery: {
    model: "topicMastery",
    fields: {
      topicId: s(80), subjectId: s(80), mastery: i(), evidence: i(), status: s(20), lastSuccessAt: d(true),
      lastActivityAt: d(true), reviewStage: i(), nextReviewAt: d(true),
    },
  },
  settings: {
    model: "settings",
    fields: {
      wakeTime: s(5), bedTime: s(5), theme: s(10), notificationsEnabled: b(), notifyLeadMinutes: i(),
      notifyAtStart: b(), soundEnabled: b(), satExamDate: sn(10), satTargetScore: i(), cppGoal: s(200),
      dailyStudyGoalMinutes: i(), weekdayModes: j(),
    },
  },
} as const satisfies Record<string, { model: string; serverOnly?: boolean; fields: Record<string, FieldSpec> }>;

export type EntityName = keyof typeof ENTITY_SPECS;

export const ENTITY_ORDER: EntityName[] = [
  "settings",
  "scheduleTemplate",
  "scheduleItem",
  "dailyPlan",
  "dailyTask",
  "taskCompletion",
  "studySession",
  "satTopic",
  "satResult",
  "errorJournal",
  "vocabularyWord",
  "vocabularyReview",
  "cppTopic",
  "cppProgress",
  "learningSettings",
  "lessonProgress",
  "assessmentAttempt",
  "exerciseAttempt",
  "skillProgress",
  "weeklyReport",
  "habit",
  "habitLog",
  "studentProfile",
  "ortAttempt",
  "ortPractice",
  "topicMastery",
];

/** Сущность записывает только сервер (клиент получает её при синхронизации). */
export function isServerOnly(entity: EntityName): boolean {
  return "serverOnly" in ENTITY_SPECS[entity] && (ENTITY_SPECS[entity] as { serverOnly?: boolean }).serverOnly === true;
}

/** Устаревшие имена сущностей от старых версий клиента (кеш PWA) → актуальные. */
export const LEGACY_ENTITY: Record<string, EntityName> = { satError: "errorJournal" };

/** JSON-поля, которым разрешён больший объём (отчёт недели, ответы теста). */
export const LARGE_JSON_FIELDS = new Set(["data", "answers", "review", "report"]);

export function isEntityName(v: unknown): v is EntityName {
  return typeof v === "string" && v in ENTITY_SPECS;
}

/** Общие поля каждой записи на клиенте. */
export interface BaseRecord {
  id: string;
  updatedAt: number; // ms, клиентское время изменения
  deletedAt?: number | null;
}

export interface SyncOp {
  opId: string;
  entity: EntityName;
  id: string;
  updatedAt: number;
  deleted: boolean;
  data: Record<string, unknown>;
}

export interface SyncOpResult {
  opId: string;
  status: "applied" | "stale" | "rejected";
  error?: string;
}

export const MAX_OPS_PER_PUSH = 200;
