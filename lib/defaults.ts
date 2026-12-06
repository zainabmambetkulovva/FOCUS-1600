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
  | "sat"
  | "sat_math"
  | "sat_rw"
  | "sat_vocab"
  | "cpp"
  | "english"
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

export const CATEGORY_META: Record<Category, { label: string; color: string; productive: boolean; study?: string }> = {
  wake: { label: "Подъём", color: "#F59E0B", productive: false },
  routine: { label: "Уход", color: "#F472B6", productive: false },
  meal: { label: "Еда", color: "#FB923C", productive: false },
  travel: { label: "Дорога", color: "#64748B", productive: false },
  school: { label: "Школа", color: "#3B82F6", productive: true },
  work: { label: "Работа", color: "#14B8A6", productive: true },
  sat: { label: "SAT", color: "#8B5CF6", productive: true, study: "sat_math" },
  sat_math: { label: "SAT Math", color: "#8B5CF6", productive: true, study: "sat_math" },
  sat_rw: { label: "SAT R&W", color: "#A78BFA", productive: true, study: "sat_rw" },
  sat_vocab: { label: "Vocabulary", color: "#C084FC", productive: true, study: "sat_vocab" },
  cpp: { label: "C++", color: "#6366F1", productive: true, study: "cpp" },
  english: { label: "Английский", color: "#22D3EE", productive: true, study: "english" },
  review: { label: "Повторение", color: "#818CF8", productive: true, study: "other" },
  homework: { label: "Домашка", color: "#0EA5E9", productive: true, study: "homework" },
  chores: { label: "Дом. дела", color: "#84CC16", productive: true },
  rest: { label: "Отдых", color: "#10B981", productive: false },
  break: { label: "Перерыв", color: "#34D399", productive: false },
  selfcare: { label: "Уход за собой", color: "#EC4899", productive: false },
  family: { label: "Семья", color: "#F97316", productive: false },
  personal: { label: "Личное время", color: "#A3A3A3", productive: false },
  sleep_prep: { label: "Ко сну", color: "#7C3AED", productive: false },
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
  "wake", "sat", "sat_math", "sat_rw", "sat_vocab", "cpp", "english", "review", "homework", "work", "sleep_prep",
];

export const DEFAULT_TEMPLATES: TemplateSeed[] = [
  {
    code: "A",
    name: "Школа + работа до 17:00",
    description: "Школа, студия до 17:00, вечерняя учёба",
    color: "#8B5CF6",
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
      { start: "14:30", end: "14:40", title: "SAT Vocabulary", category: "sat_vocab" },
      { start: "14:40", end: "15:25", title: "Дорога в студию", category: "travel" },
      { start: "15:25", end: "17:00", title: "Работа в студии", category: "work" },
      { start: "17:00", end: "18:00", title: "Дорога домой", category: "travel" },
      { start: "18:00", end: "18:15", title: "Переодеться и отдохнуть", category: "rest" },
      { start: "18:15", end: "19:00", title: "Школьные домашние задания", category: "homework" },
      { start: "19:00", end: "19:30", title: "Ужин", category: "meal" },
      { start: "19:30", end: "20:30", title: "Домашние дела", category: "chores" },
      { start: "20:30", end: "20:55", title: "Подготовка к SAT", category: "sat" },
      { start: "20:55", end: "21:10", title: "Изучение C++", category: "cpp" },
      { start: "21:10", end: "21:40", title: "Уход за собой", category: "selfcare" },
      { start: "21:40", end: "22:00", title: "Подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "B",
    name: "Школа + работа до 18:00",
    description: "Длинная смена в студии",
    color: "#6366F1",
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
      { start: "14:30", end: "14:40", title: "SAT Vocabulary", category: "sat_vocab" },
      { start: "14:40", end: "15:25", title: "Дорога в студию", category: "travel" },
      { start: "15:25", end: "18:00", title: "Работа", category: "work" },
      { start: "18:00", end: "19:00", title: "Дорога домой", category: "travel" },
      { start: "19:00", end: "19:15", title: "Переодеться и отдохнуть", category: "rest" },
      { start: "19:15", end: "19:45", title: "Ужин", category: "meal" },
      { start: "19:45", end: "20:45", title: "Домашние дела", category: "chores" },
      { start: "20:45", end: "21:15", title: "Школьные домашние задания", category: "homework" },
      { start: "21:15", end: "21:30", title: "C++ или SAT", category: "cpp" },
      { start: "21:30", end: "21:50", title: "Уход за собой", category: "selfcare" },
      { start: "21:50", end: "22:00", title: "Подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "C",
    name: "Школа без работы",
    description: "Полноценный учебный день",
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
      { start: "14:30", end: "15:15", title: "SAT Mathematics", category: "sat_math" },
      { start: "15:15", end: "15:30", title: "Перерыв", category: "break" },
      { start: "15:30", end: "16:15", title: "SAT Reading & Writing", category: "sat_rw" },
      { start: "16:15", end: "17:15", title: "Домашние дела", category: "chores" },
      { start: "17:15", end: "18:15", title: "Школьные домашние задания", category: "homework" },
      { start: "18:15", end: "18:45", title: "Прогулка и отдых", category: "rest" },
      { start: "18:45", end: "19:15", title: "Ужин", category: "meal" },
      { start: "19:15", end: "20:00", title: "C++ теория и конспект", category: "cpp" },
      { start: "20:00", end: "20:10", title: "Перерыв", category: "break" },
      { start: "20:10", end: "20:40", title: "C++ практика", category: "cpp" },
      { start: "20:40", end: "21:00", title: "SAT Vocabulary", category: "sat_vocab" },
      { start: "21:00", end: "21:30", title: "Уход за собой", category: "selfcare" },
      { start: "21:30", end: "22:00", title: "Чтение и личное время", category: "sleep_prep" },
      { start: "22:00", end: "06:40", title: "Сон", category: "sleep" },
    ],
  },
  {
    code: "D",
    name: "Выходной",
    description: "Глубокая учёба и восстановление",
    color: "#10B981",
    hasSchool: false,
    hasWork: false,
    isWeekend: true,
    items: [
      { start: "07:30", end: "08:30", title: "Подъём, уход и завтрак", category: "wake" },
      { start: "08:30", end: "09:30", title: "Домашние дела", category: "chores" },
      { start: "09:30", end: "10:30", title: "SAT Mathematics", category: "sat_math" },
      { start: "10:30", end: "10:45", title: "Перерыв", category: "break" },
      { start: "10:45", end: "11:45", title: "SAT Reading & Writing", category: "sat_rw" },
      { start: "11:45", end: "12:15", title: "Анализ ошибок SAT", category: "sat" },
      { start: "12:15", end: "13:00", title: "Обед", category: "meal" },
      { start: "13:00", end: "14:00", title: "Прогулка и отдых", category: "rest" },
      { start: "14:00", end: "15:00", title: "C++ теория", category: "cpp" },
      { start: "15:00", end: "15:15", title: "Перерыв", category: "break" },
      { start: "15:15", end: "16:00", title: "C++ мини-проект", category: "cpp" },
      { start: "16:00", end: "17:00", title: "Личное время", category: "personal" },
      { start: "17:00", end: "18:00", title: "Школьные домашние задания", category: "homework" },
      { start: "18:00", end: "19:00", title: "Семья и ужин", category: "family" },
      { start: "19:00", end: "19:30", title: "Английский язык", category: "english" },
      { start: "19:30", end: "20:00", title: "Повторение", category: "review" },
      { start: "20:00", end: "21:00", title: "Свободное время", category: "personal" },
      { start: "21:00", end: "22:00", title: "Уход за собой и подготовка ко сну", category: "sleep_prep" },
      { start: "22:00", end: "07:30", title: "Сон", category: "sleep" },
    ],
  },
];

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
  { key: "sat_math", title: "Изучать SAT Math", appliesTo: "all" },
  { key: "sat_english", title: "Изучать SAT English", appliesTo: "all" },
  { key: "vocab", title: "Повторить английские слова", appliesTo: "all" },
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
