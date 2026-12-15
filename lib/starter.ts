/**
 * Стартовое расписание нового ученика: строится из выбранных предметов.
 * Это нейтральный шаблон без чьих-либо личных дел — ученик меняет его в «Расписании».
 */
import type { Category, HabitSeed, TemplateSeed } from "./defaults";

export const STUDY_SUBJECT_IDS = ["ort", "sat", "english", "turkish", "chinese", "math", "cpp"] as const;
export type StudySubjectId = (typeof STUDY_SUBJECT_IDS)[number];

export const STUDY_SUBJECT_META: Record<StudySubjectId, { titleRu: string; titleKy: string; icon: string; minutes: number; weekendMinutes: number; category: Category; block: string }> = {
  ort: { titleRu: "ОРТ", titleKy: "ЖРТ", icon: "🇰🇬", minutes: 60, weekendMinutes: 90, category: "ort", block: "Подготовка к ОРТ" },
  sat: { titleRu: "SAT", titleKy: "SAT", icon: "🎯", minutes: 45, weekendMinutes: 60, category: "sat_math", block: "Подготовка к SAT" },
  english: { titleRu: "Английский", titleKy: "Англис тили", icon: "🇬🇧", minutes: 30, weekendMinutes: 45, category: "english", block: "Английский язык" },
  turkish: { titleRu: "Турецкий", titleKy: "Түрк тили", icon: "🇹🇷", minutes: 20, weekendMinutes: 30, category: "turkish", block: "Турецкий язык" },
  chinese: { titleRu: "Китайский", titleKy: "Кытай тили", icon: "🇨🇳", minutes: 20, weekendMinutes: 30, category: "chinese", block: "Китайский язык" },
  math: { titleRu: "Математика", titleKy: "Математика", icon: "📐", minutes: 30, weekendMinutes: 45, category: "math", block: "Математика" },
  cpp: { titleRu: "C++", titleKy: "C++", icon: "💻", minutes: 30, weekendMinutes: 45, category: "cpp", block: "Изучение C++" },
};

/** ["*"] или пустой список — выбор не сделан: показываются все предметы. */
export function chosenSubjects(studySubjects: unknown): Set<StudySubjectId> | null {
  if (!Array.isArray(studySubjects) || studySubjects.includes("*")) return null;
  return new Set(studySubjects.filter((x): x is StudySubjectId => (STUDY_SUBJECT_IDS as readonly string[]).includes(x as string)));
}

export function isChosen(studySubjects: unknown, id: StudySubjectId): boolean {
  const set = chosenSubjects(studySubjects);
  return set === null || set.has(id);
}

const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Item = TemplateSeed["items"][number];

function studyBlocks(subjects: StudySubjectId[], startMin: number, weekend: boolean): { items: Item[]; end: number } {
  const items: Item[] = [];
  let t = startMin;
  subjects.forEach((id, i) => {
    const m = STUDY_SUBJECT_META[id];
    const len = weekend ? m.weekendMinutes : m.minutes;
    items.push({ start: hm(t), end: hm(t + len), title: m.block, category: m.category });
    t += len;
    // Короткий перерыв после каждого второго занятия.
    if (i % 2 === 1 && i < subjects.length - 1) {
      items.push({ start: hm(t), end: hm(t + 10), title: "Перерыв", category: "break" });
      t += 10;
    }
  });
  return { items, end: t };
}

export function buildStarterTemplates(subjects: StudySubjectId[]): TemplateSeed[] {
  const list = STUDY_SUBJECT_IDS.filter((s) => subjects.includes(s));
  const langs = list.some((s) => s === "english" || s === "turkish" || s === "chinese" || s === "sat");

  // Учебный день (Пн–Пт).
  const wd: Item[] = [
    { start: "07:00", end: "07:30", title: "Подъём и завтрак", category: "wake" },
    { start: "07:30", end: "08:00", title: "Дорога в школу", category: "travel" },
    { start: "08:00", end: "13:30", title: "Школа", category: "school" },
    { start: "13:30", end: "14:30", title: "Обед и отдых", category: "meal" },
    { start: "14:30", end: "15:30", title: "Школьные домашние задания", category: "homework" },
    { start: "15:30", end: "16:00", title: "Отдых", category: "rest" },
  ];
  const a = studyBlocks(list, 16 * 60, false);
  wd.push(...a.items);
  let t = Math.max(a.end, 16 * 60);
  const dinner = Math.max(t, 19 * 60);
  if (dinner > t) wd.push({ start: hm(t), end: hm(dinner), title: "Свободное время", category: "personal" });
  wd.push({ start: hm(dinner), end: hm(dinner + 30), title: "Ужин", category: "meal" });
  t = dinner + 30;
  if (langs) {
    wd.push({ start: hm(t), end: hm(t + 10), title: "Повторение слов (карточки)", category: "vocab" });
    t += 10;
  }
  const bed = Math.max(t + 30, 22 * 60);
  wd.push({ start: hm(t), end: hm(bed), title: "Личное время", category: "personal" });
  wd.push({ start: hm(bed), end: hm(bed + 30), title: "Подготовка ко сну", category: "sleep_prep" });
  wd.push({ start: hm(bed + 30), end: "07:00", title: "Сон", category: "sleep" });

  // Выходной (Сб–Вс).
  const we: Item[] = [
    { start: "09:00", end: "09:30", title: "Подъём и завтрак", category: "wake" },
    { start: "09:30", end: "10:00", title: "Свободное время", category: "personal" },
  ];
  const b = studyBlocks(list, 10 * 60, true);
  we.push(...b.items);
  let u = Math.max(b.end, 10 * 60);
  we.push({ start: hm(u), end: hm(u + 30), title: "Повторение ошибок недели", category: "review" });
  u += 30;
  const lunch = Math.max(u, 13 * 60);
  if (lunch > u) we.push({ start: hm(u), end: hm(lunch), title: "Отдых", category: "rest" });
  we.push({ start: hm(lunch), end: hm(lunch + 60), title: "Обед", category: "meal" });
  we.push({ start: hm(lunch + 60), end: "22:30", title: "Отдых, семья, личное время", category: "personal" });
  we.push({ start: "22:30", end: "23:00", title: "Подготовка ко сну", category: "sleep_prep" });
  we.push({ start: "23:00", end: "09:00", title: "Сон", category: "sleep" });

  return [
    { code: "У", name: "Учебный день", description: "Школа, домашние задания и выбранные предметы", color: "#8B5CF6", hasSchool: true, hasWork: false, isWeekend: false, items: wd },
    { code: "В", name: "Выходной", description: "Больше времени на подготовку и отдых", color: "#10B981", hasSchool: false, hasWork: false, isWeekend: true, items: we },
  ];
}

/** Пн–Пт — учебный день, Сб и Вс — выходной (0 = воскресенье). */
export const STARTER_WEEKDAY_CODES: Record<number, string> = { 0: "В", 1: "У", 2: "У", 3: "У", 4: "У", 5: "У", 6: "В" };

export const STARTER_HABITS: HabitSeed[] = [
  { key: "wake_on_time", title: "Встать вовремя", appliesTo: "all" },
  { key: "breakfast", title: "Позавтракать", appliesTo: "all" },
  { key: "school", title: "Посетить школу", appliesTo: "school" },
  { key: "school_homework", title: "Выполнить школьные задания", appliesTo: "all" },
  { key: "study_plan", title: "Заниматься по плану", appliesTo: "all" },
  { key: "errors", title: "Разобрать свои ошибки", appliesTo: "all" },
  { key: "rest", title: "Отдохнуть", appliesTo: "all" },
  { key: "sleep_on_time", title: "Лечь спать вовремя", appliesTo: "all" },
];
