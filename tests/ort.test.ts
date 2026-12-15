import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeAttempt, pickFromPool, type GradeQuestion } from "../lib/ort/report";
import { computeAllMastery, topicMastery, type Evidence } from "../lib/ort/mastery";
import { buildPlan, type PlanTopic } from "../lib/ort/plan";
import { validateOrtContent, ORT_QUESTIONS, ORT_TESTS } from "../lib/ort/content";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 15);

test("начальный контент ОРТ проходит проверку; диагностика ровно 60 заданий 15/10/10/10/15", () => {
  assert.deepEqual(validateOrtContent(), []);
  const diag = ORT_TESTS.find((t) => t.id === "diag-main")!;
  assert.deepEqual(diag.parts.map((p) => p.count), [15, 10, 10, 10, 15]);
  // Пробные экзамены не выдаются за подтверждённые.
  for (const t of ORT_TESTS.filter((t) => t.kind.startsWith("mock"))) assert.equal(t.verified, false, t.id);
});

test("правильный вариант не всегда на одной позиции", () => {
  const pos = new Set(ORT_QUESTIONS.map((q) => q.correct));
  assert.ok(pos.size >= 4);
});

const Q = (id: string, topicId: string, correct: number, difficulty = 2): GradeQuestion => ({ id, sectionId: "s", topicId, passageId: null, difficulty, correct, stem: id, options: ["a", "b", "c", "d"], explanation: "e" });

test("проверка попытки: проценты, разделы, темы, пропуски, приоритет с предпосылками", () => {
  const questions = new Map([Q("q1", "t1", 0), Q("q2", "t1", 1), Q("q3", "t2", 2), Q("q4", "t2", 3, 1), Q("q5", "t3", 0)].map((q) => [q.id, q]));
  const g = gradeAttempt({
    slots: [{ id: "q1", p: 0 }, { id: "q2", p: 0 }, { id: "q3", p: 1 }, { id: "q4", p: 1 }, { id: "q5", p: 1 }],
    questions,
    answers: [{ q: "q1", a: 0 }, { q: "q2", a: 1 }, { q: "q3", a: 0 }, { q: "q4", a: null }, { q: "q5", a: 9 }],
    parts: [{ titleRu: "A", titleKy: "A" }, { titleRu: "B", titleKy: "B" }],
    topics: new Map([["t1", { titleRu: "T1", titleKy: "T1", sectionId: "s", prerequisites: [] }], ["t2", { titleRu: "T2", titleKy: "T2", sectionId: "s", prerequisites: ["t3"] }], ["t3", { titleRu: "T3", titleKy: "T3", sectionId: "s", prerequisites: [] }]]),
    timeSpentSec: 100,
  });
  assert.equal(g.correct, 2);
  assert.equal(g.total, 5);
  assert.equal(g.report.pct, 40);
  assert.deepEqual(g.report.sections.map((s) => [s.correct, s.total]), [[2, 2], [0, 3]]);
  assert.equal(g.report.unanswered, 2); // null и недопустимый вариант 9
  assert.deepEqual(g.report.strengths, ["t1"]);
  // t2 опирается на слабую t3 — t3 должна идти раньше.
  assert.ok(g.report.priority.indexOf("t3") < g.report.priority.indexOf("t2"));
  assert.ok(g.review.every((r) => typeof r.correct === "number"));
});

test("отбор: тексты не разрываются, темы покрываются по кругу, количество соблюдается", () => {
  const pool = [
    ...[1, 2, 3, 4, 5].map((i) => ({ id: `p1-${i}`, topicId: "r", passageId: "p1", seen: 0 })),
    ...[1, 2, 3, 4, 5].map((i) => ({ id: `p2-${i}`, topicId: "r", passageId: "p2", seen: 0 })),
    { id: "x", topicId: "r", passageId: null, seen: 0 },
  ];
  const ids = pickFromPool(pool, 10, 7);
  assert.equal(ids.length, 10);
  assert.ok(!ids.includes("x"));
  const mixed = pickFromPool([1, 2, 3, 4, 5, 6].flatMap((i) => [{ id: `a${i}`, topicId: "a", passageId: null, seen: 0 }, { id: `b${i}`, topicId: "b", passageId: null, seen: 0 }]), 4, 3);
  assert.equal(mixed.filter((i) => i.startsWith("a")).length, 2);
  // Реже виденные задания — в приоритете.
  const fresh = pickFromPool([{ id: "old", topicId: "a", passageId: null, seen: 5 }, { id: "new", topicId: "a", passageId: null, seen: 0 }], 1, 1);
  assert.deepEqual(fresh, ["new"]);
});

const ev = (correct: boolean, daysAgo: number, difficulty = 2, extra: Partial<Evidence> = {}): Evidence => ({ topicId: "t", correct, difficulty, hint: false, at: NOW - daysAgo * DAY, source: "test", ...extra });

test("освоение: нет данных — «не проверено»; мало данных — осторожно; учитываются сложность, подсказки, давность", () => {
  assert.equal(topicMastery("t", [], NOW).status, "untested");
  const one = topicMastery("t", [ev(true, 0)], NOW);
  assert.ok(one.mastery < 80, `один ответ не даёт «освоено»: ${one.mastery}`);
  const many = topicMastery("t", [ev(true, 3, 3), ev(true, 2, 2), ev(true, 1, 3), ev(true, 0, 2), ev(true, 0, 3)], NOW);
  assert.equal(many.status, "mastered");
  const hinted = topicMastery("t", [ev(true, 0, 2, { hint: true }), ev(true, 0, 2, { hint: true }), ev(true, 0, 2, { hint: true })], NOW);
  const clean = topicMastery("t", [ev(true, 0), ev(true, 0), ev(true, 0)], NOW);
  assert.ok(hinted.mastery < clean.mastery);
  const easyWrong = topicMastery("t", [ev(true, 0), ev(false, 0, 1)], NOW);
  const hardWrong = topicMastery("t", [ev(true, 0), ev(false, 0, 3)], NOW);
  assert.ok(easyWrong.mastery < hardWrong.mastery, "ошибка в лёгком задании весит больше");
  const oldWrong = topicMastery("t", [ev(false, 90), ev(true, 0), ev(true, 0)], NOW);
  const newWrong = topicMastery("t", [ev(true, 90), ev(true, 90), ev(false, 0)], NOW);
  assert.ok(oldWrong.mastery > newWrong.mastery, "свежие ответы важнее старых");
});

test("интервальное повторение: ступень растёт по дням, ошибка сбрасывает", () => {
  const r = topicMastery("t", [ev(true, 10), ev(true, 8), ev(true, 4)], NOW);
  assert.equal(r.reviewStage, 2);
  assert.equal(r.nextReviewAt, NOW - 4 * DAY + 7 * DAY);
  const reset = topicMastery("t", [ev(true, 10), ev(true, 8), ev(false, 4), ev(true, 3)], NOW);
  assert.equal(reset.reviewStage, 0);
});

test("маршрут: диагностика → повторение → слабые (с предпосылками) → в процессе → новое", () => {
  const T = (id: string, order: number, prerequisites: string[] = []): PlanTopic => ({ id, subjectId: "main", sectionId: "s", titleRu: id, titleKy: id, prerequisites, order, bank: 5 });
  const topics = [T("base", 1), T("adv", 2, ["base"]), T("dev", 3), T("due", 4), T("new", 5), T("new2", 6, ["new"])];
  const events: Evidence[] = [
    ...[ev(false, 1), ev(false, 1)].map((e) => ({ ...e, topicId: "base" })),
    ...[ev(false, 1, 1), ev(false, 1)].map((e) => ({ ...e, topicId: "adv" })),
    ...[ev(true, 0, 3), ev(true, 0, 3), ev(false, 0, 2)].map((e) => ({ ...e, topicId: "dev" })),
    ...[ev(true, 20, 3), ev(true, 19, 3), ev(true, 18, 3)].map((e) => ({ ...e, topicId: "due" })),
  ];
  const mastery = computeAllMastery(events, NOW);
  const plan = buildPlan({ topics, mastery, subjects: ["main"], lessonByTopic: new Map([["base", "l-base"]]), diagnosticDone: false, now: NOW });
  assert.deepEqual(plan.map((s) => s.kind), ["diagnostic", "review", "learn", "learn", "practice", "start"]);
  assert.deepEqual(plan.slice(1).map((s) => s.topicId), ["due", "base", "adv", "dev", "new"]);
  assert.equal(plan[2].lessonId, "l-base");
  // Повторный вызов даёт тот же маршрут (нет случайности).
  assert.deepEqual(buildPlan({ topics, mastery, subjects: ["main"], lessonByTopic: new Map(), diagnosticDone: true, now: NOW }).map((s) => s.topicId), ["due", "base", "adv", "dev", "new"]);
});
