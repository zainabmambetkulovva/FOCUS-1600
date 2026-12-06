import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, atMinute, dateKey, dayStartMs, formatClock, hhmmToMin, minToHHMM, spanMinutes, weekdayOf, zonedParts } from "../lib/time";
import { currentAndNext, effectiveTasks, findOverlaps, resolveTemplateId, toTimeline } from "../lib/schedule";
import { planNotifications, focusEndNotifications, LOOKBACK_MS } from "../lib/notify-plan";
import { sm2 } from "../lib/srs";
import { DEFAULT_TEMPLATES, templateItemsAsMinutes } from "../lib/defaults";
import { CPP_CURRICULUM, PASS_THRESHOLD } from "../lib/cpp-curriculum";
import { cppLevel } from "../lib/metrics";

const MIN = 60_000;

test("Бишкек UTC+6: дата и время по timestamp", () => {
  // 2026-12-05 18:30 UTC = 2026-12-06 00:30 Бишкек
  const ms = Date.UTC(2026, 11, 5, 18, 30, 15);
  assert.equal(dateKey(ms), "2026-12-06");
  assert.equal(formatClock(ms), "00:30:15");
  assert.equal(zonedParts(ms).weekday, 0); // воскресенье
  assert.equal(dayStartMs("2026-12-06"), Date.UTC(2026, 11, 5, 18, 0, 0));
  assert.equal(weekdayOf("2026-12-06"), 0);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
});

test("минуты и интервалы через полночь", () => {
  assert.equal(hhmmToMin("06:40"), 400);
  assert.equal(hhmmToMin("24:00"), null);
  assert.equal(minToHHMM(1500), "01:00");
  assert.equal(spanMinutes(1320, 400), 520); // 22:00 → 06:40
  assert.equal(spanMinutes(600, 630), 30);
});

const items = (code: string) => {
  const t = DEFAULT_TEMPLATES.find((x) => x.code === code)!;
  return templateItemsAsMinutes(t).map((it, i) => ({ ...it, id: `${code}${i}`, templateId: code }));
};
const tasksFor = (date: string, code: string) => effectiveTasks(date, undefined, [], code, items(code));

test("четыре режима корректны и без пересечений", () => {
  assert.equal(DEFAULT_TEMPLATES.length, 4);
  for (const t of DEFAULT_TEMPLATES) {
    const its = templateItemsAsMinutes(t);
    const overl = findOverlaps(its.map((x, i) => ({ id: String(i), ...x })));
    assert.equal(overl.size, 0, `пересечения в режиме ${t.code}`);
    const total = its.reduce((s, x) => s + spanMinutes(x.startMin, x.endMin), 0);
    assert.equal(total, 1440, `режим ${t.code} покрывает сутки`);
  }
});

test("текущая задача в 03:00 — вчерашний «Сон», следующая — подъём сегодня", () => {
  const today = "2026-12-07";
  const yesterday = addDays(today, -1);
  const now = atMinute(today, 180);
  const r = currentAndNext(now, [
    { date: yesterday, tasks: tasksFor(yesterday, "A") },
    { date: today, tasks: tasksFor(today, "A") },
    { date: addDays(today, 1), tasks: tasksFor(addDays(today, 1), "A") },
  ]);
  assert.equal(r.current?.task.title, "Сон");
  assert.equal(r.current?.task.date, yesterday);
  assert.equal(r.next?.task.title, "Подъём, заправить кровать");
  assert.equal(r.next?.start, atMinute(today, 400));
  assert.equal(r.current?.end, atMinute(today, 400));
});

test("переход через полночь: в 23:59 и 00:01 текущая задача — один и тот же «Сон»", () => {
  const d = "2026-12-07";
  const days = [
    { date: addDays(d, -1), tasks: tasksFor(addDays(d, -1), "C") },
    { date: d, tasks: tasksFor(d, "C") },
    { date: addDays(d, 1), tasks: tasksFor(addDays(d, 1), "C") },
  ];
  const a = currentAndNext(atMinute(d, 1439), days);
  const b = currentAndNext(atMinute(d, 1441), days);
  assert.equal(a.current?.task.id, b.current?.task.id);
  assert.equal(a.current?.task.title, "Сон");
});

test("выбор режима: явный план → день недели → первый", () => {
  const templates = [{ id: "A", code: "A", name: "A" }, { id: "D", code: "D", name: "D" }];
  assert.equal(resolveTemplateId("2026-12-06", undefined, { "0": "D" }, templates), "D");
  assert.equal(resolveTemplateId("2026-12-06", { id: "p", date: "2026-12-06", templateId: "A", dayType: "normal", materialized: false }, { "0": "D" }, templates), "A");
  assert.equal(resolveTemplateId("2026-12-07", undefined, {}, templates), "A");
});

test("уведомления: напоминание за 5 минут и в момент начала, один раз в окне", () => {
  const d = "2026-12-07";
  const tasks = tasksFor(d, "C");
  const sat = tasks.find((t) => t.title === "SAT Mathematics")!;
  const start = atMinute(d, sat.startMin);
  const settings = { notificationsEnabled: true, notifyLeadMinutes: 5, notifyAtStart: true, soundEnabled: true };
  const days = [{ date: d, dayType: "normal", tasks }];
  const pre = planNotifications(start - 5 * MIN + 30_000, days, settings, new Set());
  assert.ok(pre.some((n) => n.body === "Через 5 минут начинается SAT Mathematics"));
  const atStart = planNotifications(start + 1000, days, settings, new Set());
  assert.ok(atStart.some((n) => n.key.startsWith("start:") && n.body.includes("SAT Mathematics")));
  // Вне окна — ничего
  const late = planNotifications(start + LOOKBACK_MS + MIN, days, settings, new Set()).filter((n) => n.body.includes("SAT Mathematics"));
  assert.equal(late.length, 0);
  // Ключ стабилен (защита от дублей на уровне БД)
  const again = planNotifications(start + 2000, days, settings, new Set());
  assert.deepEqual(atStart.map((n) => n.key).sort(), again.map((n) => n.key).sort());
  // Выполненная задача — без уведомлений
  const closed = planNotifications(start + 1000, days, settings, new Set([sat.id])).filter((n) => n.body.includes("SAT Mathematics"));
  assert.equal(closed.length, 0);
  // День отдыха — без уведомлений
  assert.equal(planNotifications(start + 1000, [{ ...days[0], dayType: "rest" }], settings, new Set()).length, 0);
});

test("уведомление «Доброе утро» в момент подъёма", () => {
  const d = "2026-12-07";
  const settings = { notificationsEnabled: true, notifyLeadMinutes: 10, notifyAtStart: false, soundEnabled: false };
  const n = planNotifications(atMinute(d, 400) + 5000, [{ date: d, dayType: "normal", tasks: tasksFor(d, "A") }], settings, new Set());
  assert.ok(n.some((x) => x.body === "Доброе утро! Пора вставать" && x.silent));
});

test("окончание фокус-сессии рассчитывается по timestamp", () => {
  const started = Date.UTC(2026, 11, 6, 10, 0, 0);
  const s = { id: "s1", title: "C++", status: "running", plannedMinutes: 25, accumulatedMs: 5 * MIN, lastResumedAt: started };
  const end = started + 20 * MIN;
  const settings = { notificationsEnabled: true, notifyLeadMinutes: 5, notifyAtStart: true, soundEnabled: true };
  assert.equal(focusEndNotifications(end - 1000, [s], settings).length, 0);
  assert.equal(focusEndNotifications(end + 1000, [s], settings).length, 1);
});

test("SM-2 интервалы растут, «Снова» сбрасывает", () => {
  const now = Date.UTC(2026, 11, 6);
  let st = { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now, learnedAt: null as number | null };
  st = sm2(st, 4, now);
  assert.equal(st.intervalDays, 1);
  st = sm2(st, 4, now);
  assert.equal(st.intervalDays, 3);
  st = sm2(st, 5, now);
  assert.ok(st.intervalDays >= 7);
  assert.ok(st.learnedAt !== null);
  const fail = sm2(st, 0, now);
  assert.equal(fail.reps, 0);
  assert.equal(fail.lapses, 1);
  assert.equal(fail.dueAt, now + 10 * MIN);
});

test("C++: 24 темы, 5 вопросов, корректные ответы; 4% = 1 тема", () => {
  assert.equal(CPP_CURRICULUM.length, 24);
  for (const t of CPP_CURRICULUM) {
    assert.equal(t.quiz.length, 5, t.slug);
    for (const q of t.quiz) assert.ok(q.answer >= 0 && q.answer < q.options.length, `${t.slug}: ${q.q}`);
  }
  assert.equal(Math.round((1 / 24) * 100), 4);
  assert.equal(PASS_THRESHOLD, 80);
  assert.equal(cppLevel(new Set([1])).level.key, "beginner");
  assert.equal(cppLevel(new Set([1, 2, 3, 4, 5, 6, 7, 8])).level.key, "trainee");
});

test("timeline: «Сон» заканчивается на следующий день", () => {
  const d = "2026-12-07";
  const tl = toTimeline(d, tasksFor(d, "D"));
  const sleep = tl.find((e) => e.task.title === "Сон")!;
  assert.equal(sleep.end, atMinute(addDays(d, 1), 450));
});
