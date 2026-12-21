/**
 * ОРТ / ЖРТ: типы учебного контента. Схемы zod — единственный источник правды:
 * по ним сервер проверяет данные администратора и seed, а клиент получает типы.
 *
 * Иерархия: направление (OrtSubject: основной тест, гос. язык, предметный тест) → раздел (OrtSection)
 * → тема (OrtTopic) → уроки (OrtLesson) и задания (OrtQuestion). Тесты (OrtTest) собираются из заданий по конфигурации.
 */
import { z } from "zod";

export const ORT_LANGS = ["ru", "ky", "en"] as const;
export type OrtLang = (typeof ORT_LANGS)[number];
/** Язык интерфейса и объяснений — только русский или кыргызский. */
export type UiLang = "ru" | "ky";

export const SUBJECT_KINDS = ["main", "state", "subject"] as const;
export type OrtSubjectKind = (typeof SUBJECT_KINDS)[number];

export const QUESTION_SOURCES = ["official", "focus"] as const;
export type QuestionSource = (typeof QUESTION_SOURCES)[number];

export const TEST_KINDS = ["diagnostic", "mini_diagnostic", "topic", "section", "subject", "mock_main", "mock_state", "mock_subject"] as const;
export type OrtTestKind = (typeof TEST_KINDS)[number];

const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,79}$/, "id: латиница в нижнем регистре, цифры, - и _");
const text = (max: number) => z.string().max(max);
const req = (max: number) => z.string().trim().min(1, "обязательное поле").max(max);

/* ---------- Каталог ---------- */

export const subjectSchema = z.object({
  id,
  kind: z.enum(SUBJECT_KINDS),
  titleRu: req(120),
  titleKy: req(120),
  descriptionRu: text(2000).default(""),
  descriptionKy: text(2000).default(""),
  icon: text(8).default(""),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#8B5CF6"),
  /** Языки, на которых доступны задания. */
  langs: z.array(z.enum(ORT_LANGS)).min(1),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  published: z.boolean().default(true),
});
export type OrtSubjectDef = z.infer<typeof subjectSchema>;

export const sectionSchema = z.object({
  id,
  subjectId: id,
  titleRu: req(160),
  titleKy: req(160),
  descriptionRu: text(2000).default(""),
  descriptionKy: text(2000).default(""),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  published: z.boolean().default(true),
});
export type OrtSectionDef = z.infer<typeof sectionSchema>;

export const topicSchema = z.object({
  id,
  subjectId: id,
  sectionId: id,
  titleRu: req(160),
  titleKy: req(160),
  descriptionRu: text(2000).default(""),
  descriptionKy: text(2000).default(""),
  /** Темы, которые нужно освоить раньше (для порядка маршрута). */
  prerequisites: z.array(id).max(10).default([]),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  published: z.boolean().default(true),
});
export type OrtTopicDef = z.infer<typeof topicSchema>;

/* ---------- Урок ---------- */

/** Наглядный материал: таблица, схема-список шагов, изображение из библиотеки или простая диаграмма-шкала. */
export const visualSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("table"), title: text(200).default(""), headers: z.array(text(200)).max(8), rows: z.array(z.array(text(300)).max(8)).max(40) }),
  z.object({ type: z.literal("steps"), title: text(200).default(""), items: z.array(text(500)).min(1).max(12) }),
  z.object({ type: z.literal("image"), assetId: z.string().max(100), caption: text(300).default("") }),
  /** Интерактивная 3D-сцена из 3D-лаборатории (/lab). */
  z.object({ type: z.literal("scene3d"), sceneId: z.string().regex(/^[a-z0-9-]{1,40}$/), caption: text(300).default("") }),
  z.object({ type: z.literal("bars"), title: text(200).default(""), items: z.array(z.object({ label: text(60), value: z.number().min(0).max(1_000_000) })).min(1).max(12), unit: text(10).default("") }),
]);
export type Visual = z.infer<typeof visualSchema>;

/** Упражнение урока: проверяется на устройстве сразу после ответа (это тренировка, не тест). */
export const practiceSchema = z.object({
  q: req(2000),
  options: z.array(req(500)).min(2).max(6),
  correct: z.number().int().min(0).max(5),
  hint: text(1000).default(""),
  explanation: req(3000),
  difficulty: z.number().int().min(1).max(3).default(2),
});
export type PracticeItem = z.infer<typeof practiceSchema>;

export const lessonBodySchema = z.object({
  goal: req(1000),
  /** Подробная теория; поддерживается **жирный**, *курсив*, формулы $…$, абзацы через пустую строку. */
  theory: req(20_000),
  concepts: z.array(z.object({ term: req(200), def: req(1500) })).max(20).default([]),
  rules: z.array(z.object({ title: req(200), text: req(3000) })).max(20).default([]),
  visuals: z.array(visualSchema).max(6).default([]),
  examples: z.array(z.object({ problem: req(2000), steps: z.array(req(1500)).min(1).max(12), answer: req(500) })).min(1).max(10),
  practice: z.array(practiceSchema).min(1).max(20),
  mistakes: z.array(z.object({ mistake: req(500), fix: req(1500) })).max(12).default([]),
  summary: z.array(req(500)).min(1).max(12),
});
export type LessonBody = z.infer<typeof lessonBodySchema>;

export const lessonSchema = z.object({
  id,
  topicId: id,
  titleRu: req(200),
  titleKy: req(200),
  /** Текст урока на языках объяснения. Нужен хотя бы один. */
  body: z.object({ ru: lessonBodySchema.optional(), ky: lessonBodySchema.optional() }).refine((b) => b.ru || b.ky, "нужен текст хотя бы на одном языке"),
  /** Начальный (демонстрационный) урок FOCUS — помечается в интерфейсе. */
  starter: z.boolean().default(false),
  minutes: z.number().int().min(5).max(180).default(30),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  published: z.boolean().default(true),
});
export type OrtLessonDef = z.infer<typeof lessonSchema>;

/* ---------- Задания тестов ---------- */

export const questionTextSchema = z.object({
  stem: req(3000),
  options: z.array(req(600)).min(2).max(6),
  explanation: req(4000),
});
export type QuestionText = z.infer<typeof questionTextSchema>;

export const questionSchema = z
  .object({
    id,
    subjectId: id,
    sectionId: id,
    topicId: id,
    /** Общий текст (для «Чтения»): задания одного текста идут в тесте подряд. */
    passageId: id.nullable().default(null),
    /** Формулировки на языках заданий. Для математики — обычно ru и ky; для языковых разделов — один язык. */
    text: z.object({ ru: questionTextSchema.optional(), ky: questionTextSchema.optional(), en: questionTextSchema.optional() }),
    correct: z.number().int().min(0).max(5),
    difficulty: z.number().int().min(1).max(3),
    source: z.enum(QUESTION_SOURCES),
    /** Откуда задание: «Авторское задание FOCUS 1600» или название и год официального материала. */
    sourceNote: text(300).default(""),
    published: z.boolean().default(true),
  })
  .superRefine((q, ctx) => {
    const langs = (Object.keys(q.text) as OrtLang[]).filter((l) => q.text[l]);
    if (!langs.length) ctx.addIssue({ code: "custom", message: "нужна формулировка хотя бы на одном языке", path: ["text"] });
    const n = langs.map((l) => q.text[l]!.options.length);
    if (new Set(n).size > 1) ctx.addIssue({ code: "custom", message: "число вариантов должно совпадать во всех языках", path: ["text"] });
    if (n.length && q.correct >= n[0]) ctx.addIssue({ code: "custom", message: "номер верного ответа вне списка вариантов", path: ["correct"] });
    if (q.source === "official" && !q.sourceNote.trim()) ctx.addIssue({ code: "custom", message: "для официального материала укажите источник", path: ["sourceNote"] });
  });
export type OrtQuestionDef = z.infer<typeof questionSchema>;

export const passageSchema = z.object({
  id,
  subjectId: id,
  lang: z.enum(ORT_LANGS),
  title: text(200).default(""),
  text: req(12_000),
  source: z.enum(QUESTION_SOURCES).default("focus"),
  sourceNote: text(300).default(""),
  published: z.boolean().default(true),
});
export type OrtPassageDef = z.infer<typeof passageSchema>;

/* ---------- Тесты ---------- */

/**
 * Часть теста: откуда брать задания и сколько. Задания отбираются из опубликованных вопросов банка.
 * Если вопросов меньше, чем нужно, тест честно сообщает, что банк ещё не наполнен.
 */
export const testPartSchema = z.object({
  titleRu: req(160),
  titleKy: req(160),
  sectionId: id.optional(),
  subjectId: id.optional(),
  topicIds: z.array(id).max(40).optional(),
  /** Явный список заданий (для диагностики — фиксированный набор). */
  questionIds: z.array(id).max(200).optional(),
  count: z.number().int().min(1).max(200),
  /** Время части в минутах; null — общее время теста. */
  minutes: z.number().int().min(1).max(300).nullable().default(null),
});
export type TestPart = z.infer<typeof testPartSchema>;

export const testSchema = z.object({
  id,
  kind: z.enum(TEST_KINDS),
  subjectId: id.nullable().default(null),
  titleRu: req(200),
  titleKy: req(200),
  descriptionRu: text(3000).default(""),
  descriptionKy: text(3000).default(""),
  parts: z.array(testPartSchema).min(1).max(10),
  /** Общее время в минутах (если части без своего времени). */
  minutes: z.number().int().min(1).max(400).nullable().default(null),
  passPct: z.number().int().min(0).max(100).default(0),
  /** Структура подтверждена по официальной брошюре ЦООМО. */
  verified: z.boolean().default(false),
  year: z.number().int().min(2000).max(2100).nullable().default(null),
  sourceNote: text(1000).default(""),
  published: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});
export type OrtTestDef = z.infer<typeof testSchema>;

/* ---------- Для клиента: задание без правильного ответа ---------- */

export interface PublicQuestion {
  id: string;
  sectionId: string;
  topicId: string;
  passageId: string | null;
  difficulty: number;
  lang: OrtLang;
  stem: string;
  options: string[];
}

export interface PublicPassage {
  id: string;
  title: string;
  text: string;
}

/** Ответ ученика на одно задание. */
export interface OrtAnswer {
  q: string;
  /** Выбранный вариант или null — без ответа. */
  a: number | null;
  /** Отмечено «вернуться позже». */
  f?: boolean;
  /** Секунд на задание (оценка клиента). */
  t?: number;
}

/** Результат по одному заданию — доступен только после завершения теста. */
export interface OrtReviewItem {
  q: string;
  sectionId: string;
  topicId: string;
  difficulty: number;
  chosen: number | null;
  correct: number;
  ok: boolean;
  stem: string;
  options: string[];
  explanation: string;
  passageId: string | null;
}

export interface OrtGroupResult {
  id: string;
  titleRu: string;
  titleKy: string;
  total: number;
  correct: number;
  pct: number;
}

export interface OrtReport {
  pct: number;
  sections: OrtGroupResult[];
  topics: (OrtGroupResult & { sectionId: string })[];
  strengths: string[];
  weaknesses: string[];
  priority: string[];
  recommendations: { ru: string; ky: string }[];
  timeSpentSec: number;
  unanswered: number;
}
