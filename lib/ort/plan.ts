/**
 * Индивидуальный маршрут ОРТ. Детерминированный порядок, без случайного выбора уроков:
 *   0) диагностика, если её ещё не было;
 *   1) повторение тем, у которых наступил срок (интервальное повторение);
 *   2) слабые темы (< 50) — с учётом предпосылок: сначала базовая тема;
 *   3) темы в процессе (50–79);
 *   4) непроверенные темы выбранных направлений — по порядку программы.
 */
import type { MasteryResult } from "./mastery";

export interface PlanTopic {
  id: string;
  subjectId: string;
  sectionId: string;
  titleRu: string;
  titleKy: string;
  prerequisites: string[];
  /** Порядок в программе. */
  order: number;
  bank: number;
}

export type StepKind = "diagnostic" | "review" | "learn" | "practice" | "start";

export interface PlanStep {
  kind: StepKind;
  topicId: string | null;
  lessonId: string | null;
  testId: string;
  mastery: number | null;
  reason: { ru: string; ky: string };
}

export interface PlanInput {
  topics: PlanTopic[];
  mastery: Map<string, MasteryResult>;
  /** Направления ученика (main, state, s-…). */
  subjects: string[];
  lessonByTopic: Map<string, string>;
  diagnosticDone: boolean;
  now: number;
  limit?: number;
}

const DAY = 86_400_000;

export function buildPlan(input: PlanInput): PlanStep[] {
  const limit = input.limit ?? 12;
  const steps: PlanStep[] = [];
  const wanted = new Set(input.subjects);
  const topics = input.topics.filter((t) => wanted.has(t.subjectId)).sort((a, b) => a.order - b.order);
  const byId = new Map(topics.map((t) => [t.id, t]));
  const m = (id: string) => input.mastery.get(id);
  const step = (kind: StepKind, t: PlanTopic, reason: { ru: string; ky: string }): PlanStep => ({
    kind,
    topicId: t.id,
    lessonId: input.lessonByTopic.get(t.id) ?? null,
    testId: `topic-${t.id}`,
    mastery: m(t.id)?.status === "untested" || !m(t.id) ? null : m(t.id)!.mastery,
    reason,
  });

  if (!input.diagnosticDone && (wanted.has("main") || wanted.has("state"))) {
    steps.push({
      kind: "diagnostic", topicId: null, lessonId: null, testId: "diag-main", mastery: null,
      reason: { ru: "Начните с диагностики FOCUS (60 заданий): по её результатам маршрут подстроится под ваш уровень.", ky: "FOCUS диагностикасынан баштаңыз (60 тапшырма): анын жыйынтыгы боюнча маршрут деңгээлиңизге ылайыкташат." },
    });
  }

  const added = new Set<string>();
  const push = (s: PlanStep) => {
    if (s.topicId && added.has(s.topicId)) return;
    if (s.topicId) added.add(s.topicId);
    steps.push(s);
  };

  // 1) Повторение по сроку.
  topics
    .filter((t) => {
      const r = m(t.id);
      return r && r.nextReviewAt !== null && r.nextReviewAt <= input.now && r.mastery >= 50;
    })
    .sort((a, b) => m(a.id)!.nextReviewAt! - m(b.id)!.nextReviewAt!)
    .forEach((t) => {
      const r = m(t.id)!;
      const days = Math.max(1, Math.round((input.now - (r.lastSuccessAt ?? input.now)) / DAY));
      push(step("review", t, { ru: `Пора повторить: последний верный ответ ${days} дн. назад (освоение ${r.mastery}).`, ky: `Кайталоо убактысы: акыркы туура жооп ${days} күн мурун (өздөштүрүү ${r.mastery}).` }));
    });

  // 2) Слабые темы — с предпосылками.
  const weak = topics.filter((t) => m(t.id)?.status === "weak").sort((a, b) => m(a.id)!.mastery - m(b.id)!.mastery || a.order - b.order);
  const visit = (t: PlanTopic, depth = 0) => {
    if (added.has(t.id) || depth > 5) return;
    for (const pid of t.prerequisites) {
      const p = byId.get(pid);
      const pr = p && m(p.id);
      if (p && pr && pr.status === "weak") visit(p, depth + 1);
    }
    const r = m(t.id)!;
    push(step("learn", t, { ru: `Слабая тема: освоение ${r.mastery} по ${r.evidence} ответам. Пройдите урок и тематический тест.`, ky: `Алсыз тема: ${r.evidence} жооп боюнча өздөштүрүү ${r.mastery}. Сабакты жана тематикалык тестти өтүңүз.` }));
  };
  weak.forEach((t) => visit(t));

  // 3) В процессе.
  topics
    .filter((t) => m(t.id)?.status === "developing")
    .sort((a, b) => m(a.id)!.mastery - m(b.id)!.mastery || a.order - b.order)
    .forEach((t) => {
      const r = m(t.id)!;
      push(step("practice", t, { ru: `Закрепите тему: освоение ${r.mastery}. Решите тематический тест, чтобы подняться до 80.`, ky: `Теманы бекемдеңиз: өздөштүрүү ${r.mastery}. 80ге жетүү үчүн тематикалык тестти чыгарыңыз.` }));
    });

  // 4) Не проверено — по порядку программы, сначала темы без непройденных предпосылок.
  topics
    .filter((t) => !m(t.id) || m(t.id)!.status === "untested")
    .filter((t) => t.prerequisites.every((p) => !byId.has(p) || (m(p) && m(p)!.status !== "untested")))
    .forEach((t) => push(step("start", t, { ru: "Тема ещё не проверялась. Начните с урока или короткого теста.", ky: "Тема азырынча текшерилген эмес. Сабактан же кыска тесттен баштаңыз." })));

  return steps.slice(0, limit);
}
