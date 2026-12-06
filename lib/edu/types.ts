/**
 * Типы учебной программы. Иерархия: Subject → Level → Module → Lesson → Exercise → Assessment.
 * Контент хранится в коде (lib/edu/content/*) — работает офлайн и версионируется вместе с приложением;
 * prisma/seed.ts копирует каталог в PostgreSQL. Чтобы добавить урок, достаточно дописать его в массив модуля.
 */

export type SubjectId = "english" | "turkish" | "chinese" | "math";
export type AnySubjectId = SubjectId | "cpp";
export type Lang = "en" | "tr" | "zh";

export type LanguageSkill = "vocabulary" | "grammar" | "speaking" | "listening" | "reading" | "writing" | "pronunciation" | "characters";
export type MathSkill = "foundation" | "algebra" | "advanced" | "geometry" | "trigonometry" | "data" | "sat_math";
export type Skill = LanguageSkill | MathSkill;
export type Difficulty = "easy" | "medium" | "hard";

/** Ответ на математическую задачу: число/дробь, выражение с x, множество чисел, упорядоченная пара. */
export type MathAnswerMode = "number" | "expr" | "set" | "pair";

interface ExBase {
  /** Навык, который проверяет задание (для статистики навыков). */
  skill?: Skill;
  difficulty?: Difficulty;
  /** Объяснение правильного ответа — показывается только после проверки. */
  explain: string;
  hint?: string;
  topic?: string;
}

export type Exercise =
  | (ExBase & { kind: "choice"; q: string; options: string[]; answer: number; passage?: string; say?: { text: string; lang: Lang } })
  | (ExBase & { kind: "fill"; q: string; answers: string[] })
  | (ExBase & { kind: "order"; q: string; tokens: string[]; alt?: string[][] })
  | (ExBase & { kind: "match"; q: string; pairs: [string, string][] })
  | (ExBase & { kind: "translate"; q: string; answers: string[] })
  | (ExBase & { kind: "math"; q: string; answer: string; mode?: MathAnswerMode; accept?: string[]; steps: string[] })
  | (ExBase & { kind: "dictation"; text: string; lang: Lang; answers?: string[] })
  | (ExBase & { kind: "tone"; syllable: string; answer: 1 | 2 | 3 | 4 | 5 })
  | (ExBase & { kind: "write"; q: string; criteria: string[]; sample?: string; lang?: Lang })
  | (ExBase & { kind: "speak"; q: string; target?: string; lang: Lang; criteria: string[] })
  | (ExBase & { kind: "hanzi"; char: string; pinyin: string; meaning: string });

export type ExerciseKind = Exercise["kind"];

/** Типы с открытым ответом — не оцениваются автоматически (кнопка «Проверить в ChatGPT»). */
export const OPEN_KINDS: ExerciseKind[] = ["write", "speak", "hanzi"];
export const isGraded = (e: Exercise) => !OPEN_KINDS.includes(e.kind);

export interface Word {
  /** Слово/выражение на изучаемом языке (для китайского — иероглифы). */
  w: string;
  ru: string;
  ky?: string;
  /** Pinyin с тоновыми знаками (китайский). */
  py?: string;
  ex?: string;
  exRu?: string;
  /** Pinyin примера (китайский). */
  exPy?: string;
}

export interface Rule {
  t: string;
  /** Текст; формулы в $...$ (KaTeX), **жирный**. */
  d: string;
}

export interface Example {
  s: string;
  t: string;
  py?: string;
  n?: string;
}

export interface DialogueLine {
  who: string;
  s: string;
  t: string;
  py?: string;
}

export interface LessonDef {
  id: string;
  title: string;
  /** Название на изучаемом языке (например, «Kendini tanıtma»). */
  native?: string;
  week: number;
  kind?: "lesson" | "assessment";
  minutes?: number;
  goal: string;
  review: string[];
  explain: string[];
  /** Кыргызча түшүндүрмө — краткое объяснение на кыргызском. */
  ky?: string[];
  rules: Rule[];
  examples: Example[];
  words?: Word[];
  dialogue?: DialogueLine[];
  /** Текст для чтения (reading). */
  reading?: { title: string; text: string; translation?: string };
  practice: Exercise[];
  notebook: string[];
  quiz: Exercise[];
  summary: string[];
  homework: string[];
  skills: Skill[];
  /** sat — тема SAT, school — школьная программа, it — IT English. */
  tags?: ("sat" | "school" | "it")[];
}

export interface ModuleDef {
  id: string;
  title: string;
  description: string;
  lessons: LessonDef[];
  /** Темы модуля, контент которых ещё не опубликован (честно показываются как «скоро»). */
  planned?: string[];
}

export interface LevelDef {
  code: string;
  title: string;
  description: string;
  modules: ModuleDef[];
  /** Цели уровня (для дорожной карты будущих уровней). */
  goals?: string[];
}

export type AssessmentKind = "lesson_quiz" | "diagnostic" | "weekly" | "monthly" | "final" | "level_check" | "sat_practice";

export interface AssessmentDef {
  id: string;
  subject: SubjectId;
  kind: AssessmentKind;
  title: string;
  description: string;
  week?: number;
  lessonId?: string;
  passPct: number;
  timeLimitSec?: number;
  /** Собственные задания экзамена. */
  items?: Exercise[];
  /** Плюс задания из мини-тестов этих уроков. */
  fromLessons?: string[];
  /** Сколько заданий брать из пула уроков (по умолчанию все). */
  sample?: number;
  /** Диагностика: задание → урок, который можно засчитать при верных ответах. */
  diagnosticMap?: Record<number, string>;
  disclaimer?: string;
}

export interface SubjectDef {
  id: SubjectId;
  title: string;
  titleRu: string;
  lang?: Lang;
  icon: string;
  color: string;
  gradient: [string, string];
  startLevel: string;
  targetLevel: string;
  extraGoal?: string;
  skills: Skill[];
  levels: LevelDef[];
  assessments: AssessmentDef[];
  resources: { title: string; url: string; note: string }[];
}

/** Урок в развёрнутом виде (с контекстом уровня и модуля). */
export interface LessonRef {
  lesson: LessonDef;
  subject: SubjectId;
  level: string;
  moduleId: string;
  moduleTitle: string;
  index: number; // порядковый номер в предмете (0..)
}

export const SKILL_LABELS: Record<Skill, string> = {
  vocabulary: "Vocabulary",
  grammar: "Grammar",
  speaking: "Speaking",
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  pronunciation: "Pronunciation",
  characters: "Chinese Characters",
  foundation: "Mathematical Foundation",
  algebra: "Algebra",
  advanced: "Advanced Mathematics",
  geometry: "Geometry",
  trigonometry: "Trigonometry",
  data: "Data Analysis",
  sat_math: "SAT Mathematics",
};

export const SKILL_RU: Record<Skill, string> = {
  vocabulary: "Словарный запас",
  grammar: "Грамматика",
  speaking: "Говорение",
  listening: "Аудирование",
  reading: "Чтение",
  writing: "Письмо",
  pronunciation: "Произношение",
  characters: "Иероглифы",
  foundation: "Основы",
  algebra: "Алгебра",
  advanced: "Продвинутая математика",
  geometry: "Геометрия",
  trigonometry: "Тригонометрия",
  data: "Анализ данных",
  sat_math: "SAT Math",
};
