/**
 * Прогресс по предметам и навыкам — чистые функции поверх каталога и записей пользователя.
 * Никаких выдуманных процентов: навык без проверенных ответов показывается как «Не проверено»,
 * процент предмета — это доля пройденных ОПУБЛИКОВАННЫХ уроков.
 */
import { allLessons, getSubject } from "./catalog";
import type { LessonRef, Skill, SubjectId } from "./types";
import { SKILL_RU } from "./types";

export interface LessonProgressLike {
  lessonId: string;
  status: string;
  method?: string | null;
  bestScore?: number | null;
  sections?: string[];
  deletedAt?: number | null;
}

export interface SkillRow {
  subject: string;
  skill: string;
  correct: number;
  total: number;
  recent: boolean[];
  lastAssessedAt: number | null;
  deletedAt?: number | null;
}

export interface ModuleProgress {
  moduleId: string;
  title: string;
  level: string;
  total: number;
  passed: number;
  planned: number;
}

export interface SubjectProgress {
  subject: SubjectId;
  total: number;
  passed: number;
  /** Доля пройденных опубликованных уроков (0–100). */
  pct: number;
  current?: LessonRef;
  next?: LessonRef;
  /** Уровень, на котором находится текущий урок. */
  level: string;
  /** Неделя программы текущего урока. */
  week: number | null;
  modules: ModuleProgress[];
  inProgress: number;
}

export function progressMap<T extends LessonProgressLike>(rows: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const r of rows) if (!r.deletedAt) m.set(r.lessonId, r);
  return m;
}

export function subjectProgress(subject: SubjectId, rows: LessonProgressLike[]): SubjectProgress {
  const lessons = allLessons(subject);
  const map = progressMap(rows);
  const isPassed = (r: LessonRef) => map.get(r.lesson.id)?.status === "passed";
  const passed = lessons.filter(isPassed).length;
  const currentIdx = lessons.findIndex((r) => !isPassed(r));
  const current = currentIdx >= 0 ? lessons[currentIdx] : undefined;
  const next = currentIdx >= 0 ? lessons.slice(currentIdx + 1).find((r) => !isPassed(r)) : undefined;
  const def = getSubject(subject);
  const modules: ModuleProgress[] = [];
  for (const level of def?.levels ?? []) {
    for (const mod of level.modules) {
      modules.push({
        moduleId: mod.id,
        title: mod.title,
        level: level.code,
        total: mod.lessons.length,
        passed: mod.lessons.filter((l) => map.get(l.id)?.status === "passed").length,
        planned: mod.planned?.length ?? 0,
      });
    }
  }
  return {
    subject,
    total: lessons.length,
    passed,
    pct: lessons.length ? Math.round((passed / lessons.length) * 100) : 0,
    current,
    next,
    level: current?.level ?? lessons[lessons.length - 1]?.level ?? def?.startLevel ?? "",
    week: current?.lesson.week ?? null,
    modules,
    inProgress: lessons.filter((r) => map.get(r.lesson.id)?.status === "learning").length,
  };
}

export const SKILL_MIN_ANSWERS = 5;

export interface SkillView {
  skill: Skill;
  label: string;
  /** null — «Не проверено». */
  pct: number | null;
  /** Точность последних ответов (до 20). */
  recentPct: number | null;
  total: number;
  /** Ответов слишком мало для вывода. */
  lowData: boolean;
  lastAssessedAt: number | null;
}

/** Навыки предмета. Процент считается только по проверенным заданиям тестов. */
export function skillViews(subject: SubjectId, rows: SkillRow[]): SkillView[] {
  const def = getSubject(subject);
  if (!def) return [];
  return def.skills.map((skill) => {
    const r = rows.find((x) => !x.deletedAt && x.subject === subject && x.skill === skill);
    const total = r?.total ?? 0;
    const recent = r?.recent ?? [];
    return {
      skill,
      label: SKILL_RU[skill],
      pct: total ? Math.round(((r?.correct ?? 0) / total) * 100) : null,
      recentPct: recent.length ? Math.round((recent.filter(Boolean).length / recent.length) * 100) : null,
      total,
      lowData: total > 0 && total < SKILL_MIN_ANSWERS,
      lastAssessedAt: r?.lastAssessedAt ?? null,
    };
  });
}

/** Слабые навыки: только проверенные, с достаточным числом ответов и точностью ниже 70%. */
export function weakSkills(views: SkillView[]): SkillView[] {
  return views.filter((v) => v.pct !== null && !v.lowData && (v.recentPct ?? v.pct) < 70).sort((a, b) => (a.recentPct ?? a.pct!) - (b.recentPct ?? b.pct!));
}

/**
 * Рекомендации диагностики: уроки, все задания которых в диагностике решены верно, — кандидаты на test-out.
 * answers — пары (индекс задания → верно/неверно).
 */
export function diagnosticCandidates(map: Record<number, string> | undefined, results: (boolean | null)[]): { lessonId: string; ok: boolean }[] {
  if (!map) return [];
  const per = new Map<string, boolean>();
  results.forEach((c, i) => {
    const l = map[i];
    if (!l) return;
    per.set(l, (per.get(l) ?? true) && c === true);
  });
  return [...per.entries()].map(([lessonId, ok]) => ({ lessonId, ok }));
}

export const LESSON_SECTIONS = [
  "goal", "review", "explain", "rules", "examples", "words", "dialogue", "reading", "practice", "notebook", "quiz", "summary", "homework", "mistakes",
] as const;
export type LessonSection = (typeof LESSON_SECTIONS)[number];

export const SECTION_RU: Record<LessonSection, string> = {
  goal: "Цель урока",
  review: "Повторение",
  explain: "Объяснение",
  rules: "Правила и формулы",
  examples: "Примеры",
  words: "Новые слова",
  dialogue: "Диалог",
  reading: "Текст для чтения",
  practice: "Практика",
  notebook: "Конспект в тетрадь",
  quiz: "Мини-тест",
  summary: "Итоги",
  homework: "Домашнее задание",
  mistakes: "Мои ошибки",
};
