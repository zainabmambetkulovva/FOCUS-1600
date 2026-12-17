import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStarterTemplates, chosenSubjects, isChosen, STARTER_HABITS, STUDY_SUBJECT_IDS } from "../lib/starter";

test("стартовые режимы нового ученика пусты: никаких готовых задач и чек-листа", () => {
  const t = buildStarterTemplates([...STUDY_SUBJECT_IDS]);
  assert.equal(t.length, 2);
  for (const x of t) assert.equal(x.items.length, 0);
  assert.equal(STARTER_HABITS.length, 0);
  assert.match(t[0].description, /ОРТ/);
});

test("выбор предметов: ['*'] — показываются все, иначе только выбранные", () => {
  assert.equal(chosenSubjects(["*"]), null);
  assert.equal(isChosen(["*"], "chinese"), true);
  assert.equal(isChosen(["ort", "english"], "chinese"), false);
  assert.equal(isChosen(["ort", "english"], "english"), true);
});
