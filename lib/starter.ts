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

/**
 * Стартовые режимы дня — пустые: ученик сам добавляет свои занятия и дела
 * (готовые чужие задачи никому не навязываются). Предметы влияют только на описание.
 */
export function buildStarterTemplates(subjects: StudySubjectId[]): TemplateSeed[] {
  const names = STUDY_SUBJECT_IDS.filter((s) => subjects.includes(s)).map((s) => STUDY_SUBJECT_META[s].titleRu);
  const desc = names.length ? `Мои предметы: ${names.join(", ")}. Добавьте свои занятия.` : "Добавьте свои занятия.";
  return [
    { code: "У", name: "Учебный день", description: desc, color: "#5B52FF", hasSchool: true, hasWork: false, isWeekend: false, items: [] },
    { code: "В", name: "Выходной", description: desc, color: "#10B981", hasSchool: false, hasWork: false, isWeekend: true, items: [] },
  ];
}

/** Пн–Пт — учебный день, Сб и Вс — выходной (0 = воскресенье). */
export const STARTER_WEEKDAY_CODES: Record<number, string> = { 0: "В", 1: "У", 2: "У", 3: "У", 4: "У", 5: "У", 6: "В" };

/** Чек-лист нового ученика пуст: пункты он добавляет сам. */
export const STARTER_HABITS: HabitSeed[] = [];
