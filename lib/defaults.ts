/**
 * Стандартные данные приложения: четыре режима дня, чек-лист дисциплины, темы SAT.
 * Используются клиентом при первом запуске и prisma/seed.ts для системных пресетов.
 */
import { hhmmToMin } from "./time";

export type Category =
  | "wake"
  | "routine"
  | "meal"
  | "travel"
  | "school"
  | "work"
  | "ort"
  | "math"
  | "english"
  | "turkish"
  | "chinese"
  | "language"
  | "vocab"
  | "cpp"
  | "weekly_report"
  | "sat"
  | "sat_math"
  | "sat_rw"
  | "sat_vocab"
  | "review"
  | "homework"
  | "chores"
  | "rest"
  | "break"
  | "selfcare"
  | "family"
  | "personal"
  | "sleep_prep"
  | "sleep";

/**
 * study — учебное направление для статистики и учебного времени. SAT не дублирует предметы:
 * SAT Math входит в Mathematics, SAT Reading & Writing и SAT-слова — в English.
 */
export const CATEGORY_META: Record<Category, { label: string; color: string; productive: boolean; study?: string; legacy?: boolean }> = {
  wake: { label: "Подъём", color: "#F59E0B", productive: false },
  routine: { label: "Уход", color: "#F472B6", productive: false },
  meal: { label: "Еда", color: "#FB923C", productive: false },
  travel: { label: "Дорога", color: "#64748B", productive: false },
  school: { label: "Школа", color: "#3B82F6", productive: true },
  work: { label: "Работа", color: "#14B8A6", productive: true },
  ort: { label: "ОРТ", color: "#10B981", productive: true, study: "ort" },
  math: { label: "Mathematics", color: "#5B52FF", productive: true, study: "math" },
  english: { label: "English", color: "#22D3EE", productive: true, study: "english" },
  turkish: { label: "Turkish", color: "#EF4444", productive: true, study: "turkish" },
  chinese: { label: "Chinese", color: "#F59E0B", productive: true, study: "chinese" },
  language: { label: "Turkish / Chinese", color: "#F97316", productive: true, study: "language" },
  vocab: { label: "Повторение слов", color: "#C084FC", productive: true, study: "vocab" },
  cpp: { label: "C++", color: "#3F33D6", productive: true, study: "cpp" },
  weekly_report: { label: "Отчёт недели", color: "#10B981", productive: true, study: "review" },
  sat: { label: "SAT (Math)", color: "#5B52FF", productive: true, study: "math", legacy: true },
  sat_math: { label: "SAT Math", color: "#5B52FF", productive: true, study: "math", legacy: true },
  sat_rw: { label: "SAT R&W", color: "#A78BFA", productive: true, study: "english", legacy: true },
  sat_vocab: { label: "SAT Vocabulary", color: "#C084FC", productive: true, study: "english", legacy: true },
  review: { label: "Повторение", color: "#818CF8", productive: true, study: "review" },
  homework: { label: "Домашка", color: "#0EA5E9", productive: true, study: "homework" },
  chores: { label: "Дом. дела", color: "#84CC16", productive: true },
  rest: { label: "Отдых", color: "#10B981", productive: false },
  break: { label: "Перерыв", color: "#34D399", productive: false },
  selfcare: { label: "Уход за собой", color: "#EC4899", productive: false },
  family: { label: "Семья", color: "#F97316", productive: false },
  personal: { label: "Личное время", color: "#A3A3A3", productive: false },
  sleep_prep: { label: "Ко сну", color: "#4F46FF", productive: false },
  sleep: { label: "Сон", color: "#4C1D95", productive: false },
};

export const CATEGORIES = Object.keys(CATEGORY_META) as Category[];

export function isStudyCategory(c: string): boolean {
  return !!CATEGORY_META[c as Category]?.study;
}

export function studySubjectFor(category: string): string {
  return CATEGORY_META[category as Category]?.study ?? "other";
}

export interface TemplateSeed {
  code: string;
  name: string;
  description: string;
  color: string;
  hasSchool: boolean;
  hasWork: boolean;
  isWeekend: boolean;
  items: { start: string; end: string; title: string; category: Category; notify?: boolean }[];
}

const NOTIFY_DEFAULT: Category[] = [
  "wake", "ort", "math", "english", "turkish", "chinese", "language", "vocab", "cpp", "weekly_report",
  "sat", "sat_math", "sat_rw", "sat_vocab", "review", "homework", "work", "sleep_prep",
];

/**
 * Четыре режима дня с образовательной программой. Время сна, еды, отдыха и школьных заданий не сокращается.
 * Пункт «Турецкий / китайский» (language) по дням недели становится турецким (Пн, Ср, Пт) или китайским (Вт, Чт, Сб);
 * в воскресенье все учебные пункты превращаются в повторение и отчёты (см. adaptItemForDate в lib/schedule.ts).
 * В загруженные рабочие дни (A, B) занятия сокращены, недостающее время переносится на день C и субботу.
 */
export const DEFAULT_TEMPLATES: TemplateSeed[] = [
  {
    code: "A",
    name: "Школа + работа до 17:00",
    description: "Сокращённые занятия: Math 25, English 20 + слова 10, язык 10, C++ 15 мин. Остальное — в день C и субботу",
    color: "#5B52FF",
    hasSchool: true,
    hasWork: true,
    isWeekend: false,
    items: [
      { start: "06:40", end: "06:50", title: "Подъём, заправить кровать", category: "wake" },
      { start: "06:50", end: "07:05", title: "Умывание и уход за собой", category: "routine" },
      { start: "07:05", end: "07:20", title: "Завтрак", category: "meal" },
      { start: "07:20", end: "07:30", title: "Сборы в школу", category: "routine" },
      { start: "07:30", end: "08:00", title: "Дорога в школу", category: "travel" },
      { start: "08:00", end: "13:00", title: "Школа", category: "school" },
      { start: "13:00", end: "13:25", title: "Дорога домой", category: "travel" },
      { start: "13:25", end: "14:00", title: "Обед и отдых", category: "meal" },
      { start: "14:00", end: "14:30", title: "Макияж и сборы", category: "routine" },
      { start: "14:30", end: "14:40", title: "Повторение слов (карточки)", category: "vocab" },
      { start: "14:40", end: "15:25", title: "Дорога в студию", category: "travel" },
      { start: "15:25", end: "17:00", title: "Работа в студии", category: "work" },
      { start: "17:00", end: "18:00", title: "Дорога домой", category: "travel" },
      { start: "18:00", end: "18:15", title: "Переодеться и отдохнуть", category: "rest" },
      { start: "18:15", end: "19:00", title: "Школьные домашние задания", category: "homework" },
      { start: "19:00", end: "19:30", title: "Ужин", category: "meal" },
      { start: "19:30", end: "20:00", title: "Домашние дела", category: "chores" },
      { start: "20:00", end: "20:25", title: "Mathematics (сокращённое занятие)", category: "math" },
      { start: "20:25", end: "20:45", title: "English (сокращённое занятие)", category: "english" },
      { start: "20:45", end: "20:55", title: "Турецкий / китайский язык", category: "language" },
      { start: "20:55", end: "21:10", title: "Изучение C++", category: "cpp" },
      { start: "21:10", end: "21:40", title: "Уход за собой", category: "selfcare" },
      { start: "21:40", end: "22:00", title: "Подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "B",
    name: "Школа + работа до 18:00",
    description: "Самый загруженный день: Math 20, English 15 + слова 10, язык 10 мин. C++ переносится на субботу",
    color: "#3F33D6",
    hasSchool: true,
    hasWork: true,
    isWeekend: false,
    items: [
      { start: "06:40", end: "07:30", title: "Подъём, уход, завтрак и сборы", category: "wake" },
      { start: "07:30", end: "08:00", title: "Дорога в школу", category: "travel" },
      { start: "08:00", end: "13:00", title: "Школа", category: "school" },
      { start: "13:00", end: "13:25", title: "Дорога домой", category: "travel" },
      { start: "13:25", end: "14:00", title: "Обед и отдых", category: "meal" },
      { start: "14:00", end: "14:30", title: "Макияж и сборы", category: "routine" },
      { start: "14:30", end: "14:40", title: "Повторение слов (карточки)", category: "vocab" },
      { start: "14:40", end: "15:25", title: "Дорога в студию", category: "travel" },
      { start: "15:25", end: "18:00", title: "Работа", category: "work" },
      { start: "18:00", end: "19:00", title: "Дорога домой", category: "travel" },
      { start: "19:00", end: "19:15", title: "Переодеться и отдохнуть", category: "rest" },
      { start: "19:15", end: "19:45", title: "Ужин", category: "meal" },
      { start: "19:45", end: "20:15", title: "Домашние дела", category: "chores" },
      { start: "20:15", end: "20:45", title: "Школьные домашние задания", category: "homework" },
      { start: "20:45", end: "21:05", title: "Mathematics (сокращённое занятие)", category: "math" },
      { start: "21:05", end: "21:20", title: "English (сокращённое занятие)", category: "english" },
      { start: "21:20", end: "21:30", title: "Турецкий / китайский язык", category: "language" },
      { start: "21:30", end: "21:50", title: "Уход за собой", category: "selfcare" },
      { start: "21:50", end: "22:00", title: "Подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "C",
    name: "Школа без работы",
    description: "Полная программа: Math 45, English 45, язык 15, C++ 45 мин и повторение слов",
    color: "#22D3EE",
    hasSchool: true,
    hasWork: false,
    isWeekend: false,
    items: [
      { start: "06:40", end: "07:30", title: "Подъём, уход, завтрак и сборы", category: "wake" },
      { start: "07:30", end: "08:00", title: "Дорога в школу", category: "travel" },
      { start: "08:00", end: "13:00", title: "Школа", category: "school" },
      { start: "13:00", end: "13:25", title: "Дорога домой", category: "travel" },
      { start: "13:25", end: "14:00", title: "Обед", category: "meal" },
      { start: "14:00", end: "14:30", title: "Отдых", category: "rest" },
      { start: "14:30", end: "15:15", title: "Mathematics", category: "math" },
      { start: "15:15", end: "15:30", title: "Перерыв", category: "break" },
      { start: "15:30", end: "16:15", title: "English", category: "english" },
      { start: "16:15", end: "17:15", title: "Домашние дела", category: "chores" },
      { start: "17:15", end: "18:15", title: "Школьные домашние задания", category: "homework" },
      { start: "18:15", end: "18:45", title: "Прогулка и отдых", category: "rest" },
      { start: "18:45", end: "19:15", title: "Ужин", category: "meal" },
      { start: "19:15", end: "19:30", title: "Турецкий / китайский язык", category: "language" },
      { start: "19:30", end: "19:40", title: "Перерыв", category: "break" },
      { start: "19:40", end: "20:25", title: "C++: теория и практика", category: "cpp" },
      { start: "20:25", end: "20:40", title: "Повторение слов (карточки)", category: "vocab" },
      { start: "20:40", end: "21:00", title: "Личное время", category: "personal" },
      { start: "21:00", end: "21:30", title: "Уход за собой", category: "selfcare" },
      { start: "21:30", end: "22:00", title: "Чтение и подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "D",
    name: "Выходной",
    description: "Суббота: Math 60, English 60, китайский 20, C++ мини-проект. Воскресенье: только повторение и отчёты",
    color: "#10B981",
    hasSchool: false,
    hasWork: false,
    isWeekend: true,
    items: [
      { start: "07:30", end: "08:30", title: "Подъём, уход и завтрак", category: "wake" },
      { start: "08:30", end: "09:30", title: "Домашние дела", category: "chores" },
      { start: "09:30", end: "10:30", title: "Mathematics", category: "math" },
      { start: "10:30", end: "10:45", title: "Перерыв", category: "break" },
      { start: "10:45", end: "11:45", title: "English", category: "english" },
      { start: "11:45", end: "12:15", title: "Работа над ошибками", category: "review" },
      { start: "12:15", end: "13:00", title: "Обед", category: "meal" },
      { start: "13:00", end: "14:00", title: "Прогулка и отдых", category: "rest" },
      { start: "14:00", end: "15:00", title: "C++: практика или мини-проект", category: "cpp" },
      { start: "15:00", end: "15:15", title: "Перерыв", category: "break" },
      { start: "15:15", end: "15:35", title: "Турецкий / китайский язык", category: "language" },
      { start: "15:35", end: "17:00", title: "Личное время", category: "personal" },
      { start: "17:00", end: "18:00", title: "Школьные домашние задания", category: "homework" },
      { start: "18:00", end: "19:00", title: "Семья и ужин", category: "family" },
      { start: "19:00", end: "19:30", title: "Повторение слов (карточки)", category: "vocab" },
      { start: "19:30", end: "20:00", title: "Повторение недели", category: "review" },
      { start: "20:00", end: "21:00", title: "Свободное время", category: "personal" },
      { start: "21:00", end: "22:00", title: "Уход за собой и подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "07:30", title: "Сон", category: "sleep" },
    ],
  },
];

/** Подпись стандартных режимов версии 1 (до образовательной программы) — без подъёма и сна. */
export const LEGACY_TEMPLATE_SIGNATURES: Record<string, string> = {
  A: "410-425-routine|425-440-meal|440-450-routine|450-480-travel|480-780-school|780-805-travel|805-840-meal|840-870-routine|870-880-sat_vocab|880-925-travel|925-1020-work|1020-1080-travel|1080-1095-rest|1095-1140-homework|1140-1170-meal|1170-1230-chores|1230-1255-sat|1255-1270-cpp|1270-1300-selfcare",
  B: "450-480-travel|480-780-school|780-805-travel|805-840-meal|840-870-routine|870-880-sat_vocab|880-925-travel|925-1080-work|1080-1140-travel|1140-1155-rest|1155-1185-meal|1185-1245-chores|1245-1275-homework|1275-1290-cpp|1290-1310-selfcare",
  C: "450-480-travel|480-780-school|780-805-travel|805-840-meal|840-870-rest|870-915-sat_math|915-930-break|930-975-sat_rw|975-1035-chores|1035-1095-homework|1095-1125-rest|1125-1155-meal|1155-1200-cpp|1200-1210-break|1210-1240-cpp|1240-1260-sat_vocab|1260-1290-selfcare",
  D: "510-570-chores|570-630-sat_math|630-645-break|645-705-sat_rw|705-735-sat|735-780-meal|780-840-rest|840-900-cpp|900-915-break|915-960-cpp|960-1020-personal|1020-1080-homework|1080-1140-family|1140-1170-english|1170-1200-review|1200-1260-personal",
};

export function templateSignature(items: { startMin: number; endMin: number; category: string }[]): string {
  return [...items]
    .filter((i) => !["wake", "sleep", "sleep_prep"].includes(i.category))
    .sort((a, b) => a.startMin - b.startMin)
    .map((i) => `${i.startMin}-${i.endMin}-${i.category}`)
    .join("|");
}

export function templateItemsAsMinutes(t: TemplateSeed) {
  return t.items.map((it, i) => ({
    title: it.title,
    startMin: hhmmToMin(it.start)!,
    endMin: hhmmToMin(it.end)!,
    category: it.category,
    notify: it.notify ?? NOTIFY_DEFAULT.includes(it.category),
    sortOrder: i,
  }));
}

/** Режимы по дням недели по умолчанию (0 = воскресенье). Редактируется в настройках. */
export const DEFAULT_WEEKDAY_CODES: Record<number, string> = {
  0: "D",
  1: "A",
  2: "A",
  3: "C",
  4: "A",
  5: "B",
  6: "D",
};

export interface HabitSeed {
  key: string;
  title: string;
  appliesTo: "all" | "school" | "work" | "weekend" | "weekday";
}

export const DEFAULT_HABITS: HabitSeed[] = [
  { key: "wake_on_time", title: "Встать вовремя", appliesTo: "all" },
  { key: "breakfast", title: "Позавтракать", appliesTo: "all" },
  { key: "school", title: "Посетить школу", appliesTo: "school" },
  { key: "school_homework", title: "Выполнить школьные задания", appliesTo: "all" },
  { key: "chores", title: "Выполнить домашние дела", appliesTo: "all" },
  { key: "sat_math", title: "Заниматься Mathematics (SAT Math)", appliesTo: "all" },
  { key: "sat_english", title: "Заниматься English (SAT R&W)", appliesTo: "all" },
  { key: "language", title: "Турецкий или китайский язык", appliesTo: "all" },
  { key: "vocab", title: "Повторить изученные слова", appliesTo: "all" },
  { key: "cpp", title: "Изучать C++", appliesTo: "all" },
  { key: "no_reels", title: "Не смотреть Reels и Shorts", appliesTo: "all" },
  { key: "selfcare", title: "Позаботиться о себе", appliesTo: "all" },
  { key: "rest", title: "Отдохнуть", appliesTo: "all" },
  { key: "sleep_on_time", title: "Лечь спать вовремя", appliesTo: "all" },
];

/** Темы цифрового SAT по официальным доменам College Board. */
export const SAT_TOPICS: { section: "math" | "rw"; domain: string; name: string }[] = [
  { section: "math", domain: "Algebra", name: "Линейные уравнения с одной переменной" },
  { section: "math", domain: "Algebra", name: "Линейные функции" },
  { section: "math", domain: "Algebra", name: "Линейные уравнения с двумя переменными" },
  { section: "math", domain: "Algebra", name: "Системы линейных уравнений" },
  { section: "math", domain: "Algebra", name: "Линейные неравенства" },
  { section: "math", domain: "Advanced Math", name: "Эквивалентные выражения" },
  { section: "math", domain: "Advanced Math", name: "Нелинейные уравнения и системы" },
  { section: "math", domain: "Advanced Math", name: "Нелинейные функции (квадратичные, экспоненциальные)" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Отношения, пропорции, единицы" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Проценты" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Одномерные данные: распределения и статистика" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Двумерные данные: модели и диаграммы рассеяния" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Вероятность и условная вероятность" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Выводы по выборке и погрешность" },
  { section: "math", domain: "Problem-Solving & Data Analysis", name: "Оценка статистических утверждений" },
  { section: "math", domain: "Geometry & Trigonometry", name: "Площадь и объём" },
  { section: "math", domain: "Geometry & Trigonometry", name: "Прямые, углы и треугольники" },
  { section: "math", domain: "Geometry & Trigonometry", name: "Прямоугольные треугольники и тригонометрия" },
  { section: "math", domain: "Geometry & Trigonometry", name: "Окружности" },
  { section: "rw", domain: "Information and Ideas", name: "Central Ideas and Details" },
  { section: "rw", domain: "Information and Ideas", name: "Command of Evidence: Textual" },
  { section: "rw", domain: "Information and Ideas", name: "Command of Evidence: Quantitative" },
  { section: "rw", domain: "Information and Ideas", name: "Inferences" },
  { section: "rw", domain: "Craft and Structure", name: "Words in Context" },
  { section: "rw", domain: "Craft and Structure", name: "Text Structure and Purpose" },
  { section: "rw", domain: "Craft and Structure", name: "Cross-Text Connections" },
  { section: "rw", domain: "Expression of Ideas", name: "Rhetorical Synthesis" },
  { section: "rw", domain: "Expression of Ideas", name: "Transitions" },
  { section: "rw", domain: "Standard English Conventions", name: "Boundaries (пунктуация)" },
  { section: "rw", domain: "Standard English Conventions", name: "Form, Structure, and Sense (грамматика)" },
];

/** Стартовый набор слов цифрового SAT (реальные академические слова, не результаты). */
export const STARTER_VOCAB: { word: string; definition: string; translation: string; example: string }[] = [
  { word: "ambiguous", definition: "open to more than one interpretation", translation: "двусмысленный", example: "The ending of the novel is deliberately ambiguous." },
  { word: "corroborate", definition: "to confirm or give support to a statement or theory", translation: "подтверждать", example: "New data corroborate the researchers' hypothesis." },
  { word: "mitigate", definition: "to make less severe or painful", translation: "смягчать", example: "Trees mitigate the effects of urban heat." },
  { word: "undermine", definition: "to weaken gradually or secretly", translation: "подрывать", example: "Contradictory results undermine the claim." },
  { word: "advocate", definition: "to publicly support; a supporter", translation: "выступать за; сторонник", example: "She advocates for renewable energy." },
  { word: "underscore", definition: "to emphasize", translation: "подчёркивать", example: "The study underscores the need for sleep." },
  { word: "plausible", definition: "seeming reasonable or probable", translation: "правдоподобный", example: "That is a plausible explanation." },
  { word: "skeptical", definition: "not easily convinced; having doubts", translation: "скептический", example: "Scientists were skeptical of the early findings." },
  { word: "novel", definition: "new and original", translation: "новаторский", example: "The team used a novel approach." },
  { word: "convey", definition: "to communicate or make known", translation: "передавать (смысл)", example: "The poem conveys a sense of loss." },
  { word: "discern", definition: "to perceive or recognize", translation: "различать, распознавать", example: "It is hard to discern a pattern in the data." },
  { word: "prevalent", definition: "widespread in a particular area or time", translation: "распространённый", example: "The disease was prevalent in the region." },
  { word: "substantiate", definition: "to provide evidence to support", translation: "обосновывать", example: "He could not substantiate his claims." },
  { word: "concede", definition: "to admit that something is true, often reluctantly", translation: "признавать, уступать", example: "The author concedes that the sample was small." },
  { word: "diminish", definition: "to make or become less", translation: "уменьшать(ся)", example: "Interest diminished over time." },
  { word: "empirical", definition: "based on observation or experiment", translation: "эмпирический", example: "The theory lacks empirical support." },
  { word: "inherent", definition: "existing as a natural, permanent quality", translation: "присущий", example: "Every method has inherent limitations." },
  { word: "meticulous", definition: "showing great attention to detail", translation: "дотошный, тщательный", example: "Her notes were meticulous." },
  { word: "paradox", definition: "a seemingly contradictory statement that may be true", translation: "парадокс", example: "It is a paradox that more choice can cause less satisfaction." },
  { word: "pragmatic", definition: "dealing with things practically", translation: "прагматичный", example: "They took a pragmatic approach to the problem." },
  { word: "reconcile", definition: "to make compatible; to restore friendly relations", translation: "примирять, согласовывать", example: "It is difficult to reconcile the two accounts." },
  { word: "scrutinize", definition: "to examine closely", translation: "тщательно изучать", example: "Editors scrutinize every sentence." },
  { word: "tentative", definition: "not certain or fixed; provisional", translation: "предварительный", example: "The conclusions are tentative." },
  { word: "ubiquitous", definition: "present everywhere", translation: "вездесущий", example: "Smartphones are ubiquitous." },
  { word: "warrant", definition: "to justify or necessitate", translation: "оправдывать, требовать", example: "The results warrant further study." },
  { word: "candid", definition: "truthful and straightforward", translation: "откровенный", example: "He gave a candid interview." },
  { word: "elusive", definition: "difficult to find, catch, or achieve", translation: "неуловимый", example: "A solution remained elusive." },
  { word: "hinder", definition: "to create difficulties that delay or prevent", translation: "мешать", example: "Noise hinders concentration." },
  { word: "integral", definition: "necessary to make a whole complete", translation: "неотъемлемый", example: "Practice is integral to learning." },
  { word: "juxtapose", definition: "to place close together for contrasting effect", translation: "сопоставлять", example: "The author juxtaposes city and country life." },
];

export const SAT_LINKS = [
  { title: "Desmos Graphing Calculator", url: "https://www.desmos.com/calculator", note: "Тот же калькулятор встроен в Bluebook" },
  { title: "Khan Academy — Digital SAT", url: "https://www.khanacademy.org/test-prep/digital-sat", note: "Бесплатная официальная подготовка" },
  { title: "College Board — SAT Suite", url: "https://satsuite.collegeboard.org/sat", note: "Даты, регистрация, правила" },
  { title: "Bluebook", url: "https://bluebook.collegeboard.org/", note: "Официальные пробные тесты" },
  { title: "College Board — Practice", url: "https://satsuite.collegeboard.org/practice", note: "Практика и Question Bank" },
];

export const SAT_MILESTONES = [
  { key: "diagnostic", title: "Начальная диагностика", target: 0, hint: "Пройти первый полный пробный тест в Bluebook" },
  { key: "foundation", title: "Фундамент", target: 0, hint: "Изучить ≥ 50% тем и пройти диагностику" },
  { key: "1200", title: "1200 баллов", target: 1200, hint: "" },
  { key: "1300", title: "1300 баллов", target: 1300, hint: "" },
  { key: "1400", title: "1400 баллов", target: 1400, hint: "" },
  { key: "1500", title: "1500 баллов", target: 1500, hint: "" },
  { key: "1550", title: "1550 баллов", target: 1550, hint: "" },
  { key: "1600", title: "1600 баллов", target: 1600, hint: "" },
];

/** Стартовые SAT-слова в формате записи словаря (без прогресса повторений). */
export function starterVocabRecords(now: number) {
  return STARTER_VOCAB.map((w) => ({
    language: "en" as const,
    category: "sat",
    word: w.word,
    definition: w.definition,
    translation: w.translation,
    translationKy: null,
    pinyin: null,
    example: w.example,
    exampleTranslation: null,
    favorite: false,
    source: "starter" as const,
    lessonId: null,
    lastReviewedAt: null,
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    lapses: 0,
    dueAt: now,
    learnedAt: null,
  }));
}
