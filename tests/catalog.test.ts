import { test } from "node:test";
import assert from "node:assert/strict";
import { SUBJECTS, allLessons, allAssessmentDefs, assessmentItems, exerciseById, lessonById } from "../lib/edu/catalog";
import { checkAnswer } from "../lib/edu/grade";
import { checkMathAnswer } from "../lib/edu/mathcheck";
import { MATH_BANK } from "../lib/edu/content/math-bank";
import type { Exercise } from "../lib/edu/types";

const ID_RE = /^[A-Za-z0-9:_-]{1,200}$/;

function validateExercise(ex: Exercise, where: string) {
  switch (ex.kind) {
    case "choice":
      assert.ok(ex.options.length >= 2, `${where}: мало вариантов`);
      assert.ok(Number.isInteger(ex.answer) && ex.answer >= 0 && ex.answer < ex.options.length, `${where}: ответ вне диапазона`);
      assert.equal(new Set(ex.options).size, ex.options.length, `${where}: повторяющиеся варианты`);
      break;
    case "fill":
    case "translate":
      assert.ok(ex.answers.length > 0 && ex.answers.every((a) => a.trim()), `${where}: пустой ответ`);
      // эталонный ответ должен засчитываться самим проверяющим
      assert.equal(checkAnswer(ex, ex.answers[0]).correct, true, `${where}: эталон не засчитан`);
      break;
    case "order":
      assert.ok(ex.tokens.length >= 2, `${where}: мало токенов`);
      assert.equal(checkAnswer(ex, ex.tokens).correct, true, `${where}: эталон не засчитан`);
      break;
    case "match":
      assert.ok(ex.pairs.length >= 2, `${where}: мало пар`);
      assert.equal(new Set(ex.pairs.map((p) => p[0])).size, ex.pairs.length, `${where}: повтор левых`);
      assert.equal(new Set(ex.pairs.map((p) => p[1])).size, ex.pairs.length, `${where}: повтор правых`);
      break;
    case "math": {
      const r = checkMathAnswer(ex.answer, ex.answer, ex.mode ?? "number", ex.accept);
      assert.equal(r.ok, true, `${where}: эталон «${ex.answer}» не распознан`);
      for (const a of ex.accept ?? []) assert.equal(checkMathAnswer(a, ex.answer, ex.mode ?? "number", ex.accept).ok, true, `${where}: accept «${a}»`);
      assert.ok(ex.steps.length > 0, `${where}: нет решения`);
      break;
    }
    case "dictation":
      assert.equal(checkAnswer(ex, ex.answers?.[0] ?? ex.text).correct, true, `${where}: эталон диктанта`);
      break;
    case "tone":
      assert.ok(ex.answer >= 1 && ex.answer <= 5, `${where}: тон`);
      break;
    default:
      break;
  }
  assert.ok(typeof ex.explain === "string", `${where}: нет объяснения`);
}

test("каталог: уникальные id и корректные задания", () => {
  const ids = new Set<string>();
  for (const s of SUBJECTS) {
    const lessons = allLessons(s.id);
    assert.ok(lessons.length > 0, `${s.id}: нет уроков`);
    for (const { lesson: l } of lessons) {
      assert.match(l.id, ID_RE);
      assert.ok(!ids.has(l.id), `дубликат урока ${l.id}`);
      ids.add(l.id);
      assert.ok(l.goal && l.explain.length && l.rules.length && l.examples.length, `${l.id}: пустой урок`);
      assert.ok(l.practice.length >= 2, `${l.id}: мало практики`);
      assert.ok(l.quiz.length >= 3, `${l.id}: мало вопросов теста`);
      assert.ok(l.notebook.length && l.summary.length && l.homework.length, `${l.id}: нет конспекта/итога/ДЗ`);
      l.practice.forEach((e, i) => validateExercise(e, `${l.id}:p${i}`));
      l.quiz.forEach((e, i) => validateExercise(e, `${l.id}:q${i}`));
    }
  }
});

test("каталог: тесты ссылаются на существующие уроки", () => {
  const ids = new Set<string>();
  for (const a of allAssessmentDefs()) {
    assert.match(a.id, ID_RE);
    assert.ok(!ids.has(a.id), `дубликат теста ${a.id}`);
    ids.add(a.id);
    for (const lid of a.fromLessons ?? []) assert.ok(lessonById(lid), `${a.id}: нет урока ${lid}`);
    for (const lid of Object.values(a.diagnosticMap ?? {})) assert.ok(lessonById(lid), `${a.id}: диагностика → ${lid}`);
    (a.items ?? []).forEach((e, i) => validateExercise(e, `${a.id}:i${i}`));
    const items = assessmentItems(a, "1");
    assert.ok(items.length > 0, `${a.id}: пустой тест`);
    for (const it of items) assert.ok(exerciseById(it.id), `${a.id}: задание ${it.id} не находится`);
  }
});

test("банк задач по математике", () => {
  const ids = new Set<string>();
  for (const b of MATH_BANK) {
    assert.match(b.id, ID_RE);
    assert.ok(!ids.has(b.id), `дубликат ${b.id}`);
    ids.add(b.id);
    validateExercise(b.ex, b.id);
  }
});
