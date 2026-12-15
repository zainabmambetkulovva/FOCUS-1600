/** Начальный контент ОРТ (seed). Только для сервера/seed — в клиентский бандл не попадает. */
import { lessonSchema, passageSchema, questionSchema, sectionSchema, subjectSchema, testSchema, topicSchema } from "../types";
import { ORT_SECTIONS, ORT_SUBJECTS, ORT_TOPICS } from "./catalog";
import { LESSONS_MAIN } from "./lessons-main";
import { LESSONS_STATE } from "./lessons-state";
import { LESSONS_SUBJECTS } from "./lessons-subjects";
import { MAIN_ANALOGIES, MAIN_GRAMMAR, MAIN_MATH } from "./q-main";
import { MAIN_READING, PASSAGES } from "./q-reading";
import { STATE_QUESTIONS } from "./q-state";
import { SUBJECT_BIO, SUBJECT_CHEM, SUBJECT_ENG, SUBJECT_HIST, SUBJECT_KYRLIT, SUBJECT_MATH, SUBJECT_PHYS, SUBJECT_RULIT } from "./q-subjects";
import { ORT_TESTS } from "./tests";

export const ORT_QUESTIONS = [
  ...MAIN_MATH,
  ...MAIN_ANALOGIES,
  ...MAIN_READING,
  ...MAIN_GRAMMAR,
  ...STATE_QUESTIONS,
  ...SUBJECT_MATH,
  ...SUBJECT_BIO,
  ...SUBJECT_CHEM,
  ...SUBJECT_PHYS,
  ...SUBJECT_HIST,
  ...SUBJECT_ENG,
  ...SUBJECT_KYRLIT,
  ...SUBJECT_RULIT,
];
export const ORT_LESSONS = [...LESSONS_MAIN, ...LESSONS_STATE, ...LESSONS_SUBJECTS];
export const ORT_PASSAGES = PASSAGES;
export { ORT_SECTIONS, ORT_SUBJECTS, ORT_TESTS, ORT_TOPICS };

/** Полная проверка начального контента: схемы, ссылки, уникальность id, диагностика 60 заданий. Возвращает список проблем. */
export function validateOrtContent(): string[] {
  const errs: string[] = [];
  const check = <T>(kind: string, schema: { safeParse(v: unknown): { success: boolean; error?: { issues: { path: (string | number)[]; message: string }[] } } }, items: (T & { id: string })[]) => {
    const seen = new Set<string>();
    for (const it of items) {
      if (seen.has(it.id)) errs.push(`${kind} ${it.id}: повторяющийся id`);
      seen.add(it.id);
      const r = schema.safeParse(it);
      if (!r.success) for (const i of r.error!.issues) errs.push(`${kind} ${it.id}: ${i.path.join(".")} — ${i.message}`);
    }
    return seen;
  };
  const subjects = check("subject", subjectSchema, ORT_SUBJECTS);
  const sections = check("section", sectionSchema, ORT_SECTIONS);
  const topics = check("topic", topicSchema, ORT_TOPICS);
  const passages = check("passage", passageSchema, PASSAGES);
  const questions = check("question", questionSchema, ORT_QUESTIONS);
  check("lesson", lessonSchema, ORT_LESSONS);
  check("test", testSchema, ORT_TESTS);

  const sectionById = new Map(ORT_SECTIONS.map((s) => [s.id, s]));
  for (const s of ORT_SECTIONS) if (!subjects.has(s.subjectId)) errs.push(`section ${s.id}: нет предмета ${s.subjectId}`);
  for (const t of ORT_TOPICS) {
    if (sectionById.get(t.sectionId)?.subjectId !== t.subjectId) errs.push(`topic ${t.id}: раздел ${t.sectionId} не из предмета ${t.subjectId}`);
    for (const p of t.prerequisites) if (!topics.has(p)) errs.push(`topic ${t.id}: нет темы-предпосылки ${p}`);
  }
  for (const q of ORT_QUESTIONS) {
    if (q.passageId && !passages.has(q.passageId)) errs.push(`question ${q.id}: нет текста ${q.passageId}`);
    if (!sections.has(q.sectionId)) errs.push(`question ${q.id}: нет раздела ${q.sectionId}`);
  }
  for (const l of ORT_LESSONS) {
    if (!topics.has(l.topicId)) errs.push(`lesson ${l.id}: нет темы ${l.topicId}`);
    for (const lang of ["ru", "ky"] as const) {
      const b = l.body[lang];
      if (!b) continue;
      b.practice.forEach((p, i) => p.correct >= p.options.length && errs.push(`lesson ${l.id}.${lang}: упражнение ${i + 1} — верный ответ вне списка`));
    }
  }
  const qById = new Map(ORT_QUESTIONS.map((q) => [q.id, q]));
  for (const t of ORT_TESTS) {
    for (const p of t.parts) {
      if (p.sectionId && !sections.has(p.sectionId)) errs.push(`test ${t.id}: нет раздела ${p.sectionId}`);
      if (p.subjectId && !subjects.has(p.subjectId)) errs.push(`test ${t.id}: нет предмета ${p.subjectId}`);
      for (const id of p.questionIds ?? []) if (!questions.has(id)) errs.push(`test ${t.id}: нет задания ${id}`);
      for (const id of p.topicIds ?? []) if (!topics.has(id)) errs.push(`test ${t.id}: нет темы ${id}`);
      // Фиксированный набор должен давать нужное число заданий на каждом языке задания.
      if (p.questionIds) {
        for (const lang of ["ru", "ky"] as const) {
          const avail = p.questionIds.filter((id) => qById.get(id)?.text[lang]).length;
          const anyLang = p.questionIds.filter((id) => qById.get(id)).length;
          if (avail < p.count && anyLang < p.count) errs.push(`test ${t.id}, часть «${p.titleRu}»: на языке ${lang} только ${avail} из ${p.count}`);
        }
      }
    }
  }
  const diag = ORT_TESTS.find((t) => t.id === "diag-main");
  const total = diag?.parts.reduce((s, p) => s + p.count, 0);
  if (total !== 60) errs.push(`диагностика: ${total} заданий вместо 60`);
  return errs;
}
