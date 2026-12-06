/**
 * Реестр учебной программы: плоский список уроков, поиск уроков/заданий/тестов по id,
 * автоматические мини-тесты уроков и еженедельные проверки. Чистые функции — работают на клиенте и сервере.
 */
import { SUBJECTS } from "./content";
import { MATH_BANK } from "./content/math-bank";
import { seededShuffle } from "./grade";
import type { AssessmentDef, Exercise, LessonDef, LessonRef, SubjectDef, SubjectId } from "./types";

export { SUBJECTS };

const subjectMap = new Map<SubjectId, SubjectDef>(SUBJECTS.map((s) => [s.id, s]));

export function getSubject(id: string): SubjectDef | undefined {
  return subjectMap.get(id as SubjectId);
}

export const SUBJECT_IDS = SUBJECTS.map((s) => s.id);
export const isSubjectId = (v: unknown): v is SubjectId => typeof v === "string" && subjectMap.has(v as SubjectId);

const lessonCache = new Map<SubjectId, LessonRef[]>();

export function allLessons(subject: SubjectId): LessonRef[] {
  const hit = lessonCache.get(subject);
  if (hit) return hit;
  const s = subjectMap.get(subject);
  const out: LessonRef[] = [];
  if (s) {
    for (const level of s.levels) {
      for (const mod of level.modules) {
        for (const lesson of mod.lessons) {
          out.push({ lesson, subject, level: level.code, moduleId: mod.id, moduleTitle: mod.title, index: out.length });
        }
      }
    }
  }
  lessonCache.set(subject, out);
  return out;
}

let lessonIndex: Map<string, LessonRef> | null = null;
export function lessonById(id: string): LessonRef | undefined {
  if (!lessonIndex) {
    lessonIndex = new Map();
    for (const s of SUBJECTS) for (const l of allLessons(s.id)) lessonIndex.set(l.lesson.id, l);
  }
  return lessonIndex.get(id);
}

export function subjectOfLesson(id: string): SubjectId | undefined {
  return lessonById(id)?.subject;
}

export const exerciseId = (lessonId: string, section: "quiz" | "practice", i: number) => `${lessonId}:${section === "quiz" ? "q" : "p"}${i}`;
export const quizAssessmentId = (lessonId: string) => `${lessonId}:quiz`;

export function lessonQuizAssessment(ref: LessonRef): AssessmentDef {
  const l = ref.lesson;
  return {
    id: quizAssessmentId(l.id),
    subject: ref.subject,
    kind: "lesson_quiz",
    title: l.kind === "assessment" ? l.title : `Мини-тест: ${l.title}`,
    description: l.kind === "assessment" ? l.goal : "Проверка знаний по уроку. Зачёт от 80%.",
    week: l.week,
    lessonId: l.id,
    passPct: 80,
  };
}

/** Еженедельные проверки строятся автоматически из мини-тестов уроков недели. */
function weeklyAssessments(s: SubjectDef): AssessmentDef[] {
  const byWeek = new Map<number, string[]>();
  for (const ref of allLessons(s.id)) {
    if (ref.lesson.kind === "assessment" || !ref.lesson.quiz.length) continue;
    byWeek.set(ref.lesson.week, [...(byWeek.get(ref.lesson.week) ?? []), ref.lesson.id]);
  }
  return [...byWeek.entries()]
    .filter(([, ids]) => ids.length > 0)
    .map(([week, ids]) => ({
      id: `${s.id}-week-${week}`,
      subject: s.id,
      kind: "weekly" as const,
      title: `Проверка недели ${week}`,
      description: "Задания из мини-тестов уроков недели в случайном порядке.",
      week,
      passPct: 80,
      fromLessons: ids,
      sample: 12,
    }));
}

const assessmentCache = new Map<SubjectId, AssessmentDef[]>();

export function subjectAssessments(subject: SubjectId): AssessmentDef[] {
  const hit = assessmentCache.get(subject);
  if (hit) return hit;
  const s = subjectMap.get(subject);
  const list = s ? [...s.assessments, ...weeklyAssessments(s)] : [];
  assessmentCache.set(subject, list);
  return list;
}

/** Все тесты (включая мини-тесты уроков) — для каталога в базе данных. */
export function allAssessmentDefs(): AssessmentDef[] {
  const out: AssessmentDef[] = [];
  for (const s of SUBJECTS) {
    out.push(...subjectAssessments(s.id));
    for (const ref of allLessons(s.id)) out.push(lessonQuizAssessment(ref));
  }
  return out;
}

let assessmentIndex: Map<string, AssessmentDef> | null = null;
export function assessmentById(id: string): AssessmentDef | undefined {
  if (!assessmentIndex) assessmentIndex = new Map(allAssessmentDefs().map((a) => [a.id, a]));
  return assessmentIndex.get(id);
}

export interface AssessmentItem {
  id: string;
  ex: Exercise;
  lessonId: string | null;
}

/**
 * Задания теста. Собственные задания идут первыми; задания из уроков берутся с их исходными id,
 * чтобы журнал ошибок и навыки ссылались на одно и то же задание. seed меняет выборку между попытками.
 */
export function assessmentItems(def: AssessmentDef, seed = "0"): AssessmentItem[] {
  if (def.kind === "lesson_quiz" && def.lessonId) {
    const ref = lessonById(def.lessonId);
    return (ref?.lesson.quiz ?? []).map((ex, i) => ({ id: exerciseId(def.lessonId!, "quiz", i), ex, lessonId: def.lessonId! }));
  }
  const own: AssessmentItem[] = (def.items ?? []).map((ex, i) => ({ id: `${def.id}:i${i}`, ex, lessonId: def.diagnosticMap?.[i] ?? null }));
  let pool: AssessmentItem[] = [];
  for (const lid of def.fromLessons ?? []) {
    const ref = lessonById(lid);
    if (!ref) continue;
    pool.push(...ref.lesson.quiz.map((ex, i) => ({ id: exerciseId(lid, "quiz", i), ex, lessonId: lid })));
  }
  if (def.sample && pool.length > def.sample) pool = seededShuffle(pool, `${def.id}:${seed}`).slice(0, def.sample);
  return [...own, ...pool];
}

/** Поиск задания по id (для тренировки по ошибкам). */
export function exerciseById(id: string): { ex: Exercise; lessonId: string | null; subject: SubjectId | null } | undefined {
  const m = /^(.*):(q|p)(\d+)$/.exec(id);
  if (m) {
    const ref = lessonById(m[1]);
    if (ref) {
      const ex = (m[2] === "q" ? ref.lesson.quiz : ref.lesson.practice)[Number(m[3])];
      if (ex) return { ex, lessonId: ref.lesson.id, subject: ref.subject };
    }
  }
  const a = /^(.*):i(\d+)$/.exec(id);
  if (a) {
    const def = assessmentById(a[1]);
    const ex = def?.items?.[Number(a[2])];
    if (def && ex) return { ex, lessonId: def.diagnosticMap?.[Number(a[2])] ?? null, subject: def.subject };
  }
  const q = MATH_BANK.find((x) => x.id === id);
  if (q) return { ex: q.ex, lessonId: null, subject: "math" };
  return undefined;
}

export function lessonWordsCount(l: LessonDef) {
  return l.words?.length ?? 0;
}

/** Слова всех уроков предмета (для словаря и разговорной практики). */
export function subjectWords(subject: SubjectId) {
  return allLessons(subject).flatMap((r) => (r.lesson.words ?? []).map((w, i) => ({ ...w, lessonId: r.lesson.id, key: `${r.lesson.id}:w${i}` })));
}
