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
}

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
      subject: s(30), title: s(200), mode: s(20), taskId: sn(200), topicId: sn(100), status: s(20),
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
  satError: {
    model: "sATError",
    fields: {
      date: s(10), section: s(10), topicId: sn(100), question: s(4000), myAnswer: sn(500), correctAnswer: sn(500),
      reason: s(30), explanation: sn(4000), reviewed: b(),
    },
  },
  vocabularyWord: {
    model: "vocabularyWord",
    fields: {
      word: s(100), definition: s(1000), translation: sn(300), example: sn(1000),
      ease: f(), intervalDays: i(), reps: i(), lapses: i(), dueAt: d(), learnedAt: d(true),
    },
  },
  vocabularyReview: {
    model: "vocabularyReview",
    fields: { wordId: s(100), grade: i(), reviewedAt: d(), date: s(10), intervalAfter: i() },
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
  habit: {
    model: "habit",
    fields: { key: s(60), title: s(200), appliesTo: s(20), sortOrder: i(), active: b() },
  },
  habitLog: {
    model: "habitLog",
    fields: { habitId: s(100), date: s(10), status: s(20) },
  },
  settings: {
    model: "settings",
    fields: {
      wakeTime: s(5), bedTime: s(5), theme: s(10), notificationsEnabled: b(), notifyLeadMinutes: i(),
      notifyAtStart: b(), soundEnabled: b(), satExamDate: sn(10), satTargetScore: i(), cppGoal: s(200),
      dailyStudyGoalMinutes: i(), weekdayModes: j(),
    },
  },
} as const satisfies Record<string, { model: string; fields: Record<string, FieldSpec> }>;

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
  "satError",
  "vocabularyWord",
  "vocabularyReview",
  "cppTopic",
  "cppProgress",
  "habit",
  "habitLog",
];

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
