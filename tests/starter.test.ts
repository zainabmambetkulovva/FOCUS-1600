import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStarterTemplates, chosenSubjects, isChosen, STUDY_SUBJECT_IDS } from "../lib/starter";
import { templateItemsAsMinutes } from "../lib/defaults";
import { findOverlaps } from "../lib/schedule";

test("стартовое расписание: только выбранные предметы, без наложений и личных дел", () => {
  for (const subjects of [["ort"], ["ort", "english", "turkish"], [...STUDY_SUBJECT_IDS]] as const) {
    for (const t of buildStarterTemplates([...subjects])) {
      const items = templateItemsAsMinutes(t).map((it, i) => ({ ...it, id: String(i) }));
      assert.equal(findOverlaps(items).size, 0, `${t.code}: пункты накладываются`);
      const titles = items.map((i) => i.title).join(" | ");
      assert.ok(!/студи|Макияж|Работа/.test(titles), "нет личных пунктов");
      if (!subjects.includes("chinese" as never)) assert.ok(!/Китайск/.test(titles));
      assert.ok(/Подготовка к ОРТ/.test(titles));
      const day = items.filter((i) => i.category !== "sleep").reduce((a, i) => a + (i.endMin - i.startMin), 0);
      assert.ok(day <= 24 * 60);
    }
  }
});

test("выбор предметов: ['*'] — показываются все, иначе только выбранные", () => {
  assert.equal(chosenSubjects(["*"]), null);
  assert.equal(isChosen(["*"], "chinese"), true);
  assert.equal(isChosen(["ort", "english"], "chinese"), false);
  assert.equal(isChosen(["ort", "english"], "english"), true);
});
