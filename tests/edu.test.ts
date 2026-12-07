import { test } from "node:test";
import assert from "node:assert/strict";
import { checkMathAnswer } from "../lib/edu/mathcheck";
import { checkAnswer, summarize, wordMatches, type UserAnswer } from "../lib/edu/grade";
import { reviewError, reviewSrs, masteryLabel } from "../lib/edu/srs";
import { diagnosticCandidates, skillViews, subjectProgress, weakSkills } from "../lib/edu/progress";
import { allLessons, assessmentById, assessmentItems, exerciseById } from "../lib/edu/catalog";
import { adaptItemForDate } from "../lib/schedule";
import { DEFAULT_TEMPLATES, LEGACY_TEMPLATE_SIGNATURES, templateItemsAsMinutes, templateSignature } from "../lib/defaults";
import { learningDigestNotifications, notifyKeyFor, planNotifications, urlFor } from "../lib/notify-plan";
import { buildWeeklyReport } from "../lib/edu/report";
import { subjectGroup } from "../lib/metrics";
import { toneOf, toNumbered } from "../lib/edu/pinyin";
import { mc, m, ord, match, tone, fill, tr } from "../lib/edu/content/h";

const DAY = 86_400_000;

test("проверка математических ответов", () => {
  const ok = (u: string, e: string, mode?: "number" | "expr" | "set" | "pair", acc: string[] = []) => checkMathAnswer(u, e, mode, acc).ok;
  assert.ok(ok("x = 5", "5"));
  assert.ok(ok("10/4", "5/2"));
  assert.ok(ok("2,5", "5/2"));
  assert.ok(ok("2√3", "sqrt(12)"));
  assert.ok(ok("12π", "12π"));
  assert.ok(ok("−3", "-3"));
  assert.ok(ok("3; -4", "-4; 3", "set"));
  assert.ok(ok("x = 2 or x = -3", "2; -3", "set"));
  assert.ok(ok("(2; 3)", "(2; 3)", "pair"));
  assert.ok(!ok("(3; 2)", "(2; 3)", "pair"));
  assert.ok(ok("(x+3)^2", "x^2+6x+9", "expr"));
  assert.ok(!ok("x^2+9", "x^2+6x+9", "expr"));
  assert.ok(!ok("4", "5"));
  assert.ok(!ok("", "5"));
  assert.ok(!ok("abc", "5"));
});

test("проверка заданий: выбор, порядок, соответствие, тон", () => {
  const c = mc("q", ["a", "b", "c"], 1, "e");
  assert.equal(checkAnswer(c, 1).correct, true);
  assert.equal(checkAnswer(c, 0).correct, false);
  assert.equal(checkAnswer(c, null).correct, false);
  const o = ord("q", "I | am | here", "e");
  assert.equal(checkAnswer(o, ["I", "am", "here"]).correct, true);
  assert.equal(checkAnswer(o, ["am", "I", "here"]).correct, false);
  const mt = match("q", [["a", "1"], ["b", "2"]], "e");
  assert.equal(checkAnswer(mt, ["1", "2"]).correct, true);
  assert.equal(checkAnswer(mt, ["2", "1"]).correct, false);
  const t = tone("mǎ", "e");
  assert.equal(t.kind === "tone" && t.answer, 3);
  assert.equal(checkAnswer(t, 3).correct, true);
  assert.equal(toneOf("ma"), 5);
  assert.equal(toNumbered("nǐ hǎo"), "ni3 hao3");
  const mm = m("q", "7", ["s"]);
  assert.equal(checkAnswer(mm, "7").correct, true);
});

test("процент считает только автоматически проверенные задания", () => {
  const s = summarize([true, false, null, true]);
  assert.equal(s.total, 3);
  assert.equal(s.correct, 2);
  assert.equal(s.open, 1);
  assert.equal(s.pct, 67);
  assert.equal(summarize([null]).pct, 0);
});

test("SRS слов: 1 → 3 → 7 → 14 → 30 и «выучено» только после интервала ≥ 7", () => {
  const now = Date.UTC(2026, 0, 1);
  let w = { ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: now, learnedAt: null as number | null };
  const seen: number[] = [];
  for (let i = 0; i < 5; i++) {
    w = reviewSrs(w, 4, now + i * DAY);
    seen.push(w.intervalDays);
    if (i < 3) assert.equal(w.learnedAt, null, `шаг ${i}`);
  }
  assert.deepEqual(seen, [1, 3, 7, 14, 30]);
  assert.ok(w.learnedAt);
  const failed = reviewSrs(w, 0, now);
  assert.equal(failed.reps, 0);
  assert.equal(failed.lapses, 1);
  assert.equal(masteryLabel({ reps: 0, learnedAt: null, lapses: 0, lastReviewedAt: null }).label, "Новое");
});

test("журнал ошибок: 1 → 3 → 7 → 14 дней, ошибка сбрасывает шаг", () => {
  const now = 0;
  let e = { stage: 0 };
  const r1 = reviewError(e, true, now);
  assert.equal(r1.nextReviewAt, 3 * DAY);
  e = r1;
  const r2 = reviewError(e, true, now);
  assert.equal(r2.nextReviewAt, 7 * DAY);
  const r3 = reviewError(r2, true, now);
  assert.equal(r3.nextReviewAt, 14 * DAY);
  const r4 = reviewError(r3, true, now);
  assert.equal(r4.status, "fixed");
  assert.equal(reviewError(r3, false, now).stage, 0);
});

test("прогресс: без данных навыки «Не проверено», процент — доля пройденных уроков", () => {
  const p0 = subjectProgress("turkish", []);
  assert.equal(p0.pct, 0);
  assert.equal(p0.current?.lesson.id, "tr-01");
  const p1 = subjectProgress("turkish", [{ lessonId: "tr-01", status: "passed" }]);
  assert.equal(p1.passed, 1);
  assert.equal(p1.current?.lesson.id, "tr-02");
  const views = skillViews("chinese", []);
  assert.ok(views.length > 0);
  assert.ok(views.every((v) => v.pct === null));
  assert.equal(weakSkills(views).length, 0);
  const sv = skillViews("math", [{ subject: "math", skill: "algebra", correct: 2, total: 10, recent: Array(10).fill(false).map((_, i) => i < 2), lastAssessedAt: 1 }]);
  assert.equal(sv.find((v) => v.skill === "algebra")?.pct, 20);
  assert.equal(weakSkills(sv)[0].skill, "algebra");
});

test("диагностика → кандидаты на экстерн", () => {
  const def = assessmentById("math-diagnostic")!;
  const n = def.items!.length;
  const res = Array.from({ length: n }, (_, i) => i !== 0);
  const c = diagnosticCandidates(def.diagnosticMap, res);
  assert.equal(c.find((x) => x.lessonId === "math-01")?.ok, false);
  assert.equal(c.find((x) => x.lessonId === "math-02")?.ok, true);
});

test("каталог: 12 недель по каждому новому предмету и тесты строятся", () => {
  for (const s of ["english", "turkish", "chinese", "math"] as const) {
    const weeks = new Set(allLessons(s).map((r) => r.lesson.week));
    for (let w = 1; w <= 12; w++) assert.ok(weeks.has(w), `${s}: нет недели ${w}`);
  }
  const quiz = assessmentById("tr-05:quiz")!;
  assert.ok(assessmentItems(quiz).length >= 3);
  const final = assessmentById("math-final")!;
  const a = assessmentItems(final, "1").map((x) => x.id);
  const b = assessmentItems(final, "2").map((x) => x.id);
  assert.equal(a.length, 30);
  assert.notDeepEqual(a, b, "пересдача — другая выборка");
  assert.ok(exerciseById("math-01:q0"));
  assert.ok(exerciseById("mb-001"));
});

test("расписание: язык по дням и воскресенье — только повторение", () => {
  const item = { title: "Турецкий / китайский язык", category: "language" };
  assert.equal(adaptItemForDate(item, "2026-12-07").category, "turkish"); // пн
  assert.equal(adaptItemForDate(item, "2026-12-08").category, "chinese"); // вт
  assert.equal(adaptItemForDate(item, "2026-12-06").category, "review"); // вс
  assert.match(adaptItemForDate({ title: "Math", category: "math" }, "2026-12-06").title, /ошибками/);
  assert.equal(adaptItemForDate({ title: "Math", category: "math" }, "2026-12-07").title, "Math");
});

test("стандартные режимы v2 отличаются от v1 (обновление не затрагивает изменённые)", () => {
  for (const t of DEFAULT_TEMPLATES) {
    const legacy = LEGACY_TEMPLATE_SIGNATURES[t.code];
    if (legacy) assert.notEqual(templateSignature(templateItemsAsMinutes(t)), legacy, t.code);
  }
});

test("SAT не дублирует предметы в статистике", () => {
  assert.equal(subjectGroup("sat_math"), "math");
  assert.equal(subjectGroup("sat"), "math");
  assert.equal(subjectGroup("sat_rw"), "english");
  assert.equal(subjectGroup("sat_vocab"), "english");
  assert.equal(subjectGroup("turkish"), "turkish");
});

test("уведомления по предметам: выключенный предмет молчит, ссылка ведёт в раздел", () => {
  const date = "2026-12-07";
  const start = Date.UTC(2026, 11, 7, 12, 0) - 6 * 3600_000; // 12:00 Бишкек
  const tasks = [{ id: "t1", date, title: "Турецкий", startMin: 720, endMin: 750, category: "turkish", notify: true, sortOrder: 0 }];
  const base = { notificationsEnabled: true, notifyLeadMinutes: 5, notifyAtStart: true, soundEnabled: true };
  const on = planNotifications(start + 1000, [{ date, dayType: "normal", tasks }], base, new Set());
  assert.equal(on.length, 2); // напоминание за 5 минут и в момент начала
  assert.ok(on.every((n) => n.url === "/study/turkish"));
  const off = planNotifications(start + 1000, [{ date, dayType: "normal", tasks }], { ...base, subjectNotify: { turkish: false } }, new Set());
  assert.equal(off.length, 0);
  assert.equal(notifyKeyFor("sat_math"), "math");
  assert.equal(urlFor("vocab"), "/study/vocab");
});

test("учебная сводка: только при наличии долгов, отчёт по воскресеньям", () => {
  const s = { notificationsEnabled: true, notifyLeadMinutes: 5, notifyAtStart: true, soundEnabled: true };
  const at = 1_000_000;
  assert.equal(learningDigestNotifications(at, { date: "2026-12-07", at, weekday: 1, wordsDue: 0, errorsDue: 0, reportSaved: false }, s).length, 0);
  const d = learningDigestNotifications(at, { date: "2026-12-06", at, weekday: 0, wordsDue: 5, errorsDue: 2, reportSaved: false }, s);
  assert.equal(d.length, 2);
  assert.match(d[0].body, /5 слов и 2 ошибок/);
  assert.equal(learningDigestNotifications(at, { date: "2026-12-06", at, weekday: 0, wordsDue: 0, errorsDue: 0, reportSaved: true }, s).length, 0);
});

test("отчёт недели: пустые данные дают null, а не выдуманные проценты", () => {
  const r = buildWeeklyReport({
    weekStart: "2026-11-30",
    now: Date.UTC(2026, 11, 6),
    sessions: [],
    tasks: [],
    completions: [],
    lessons: [],
    attempts: [],
    errors: [],
    words: [],
    reviews: [],
    skills: [],
    sat: [],
    planPct: new Map(),
  });
  assert.equal(r.totalMinutes, 0);
  assert.equal(r.discipline.avgPlanPct, null);
  assert.ok(r.subjects.every((s) => s.avgScore === null && s.untested.length > 0));
  assert.equal(r.weekEnd, "2026-12-06");
});

test("ввод с iPhone: заглавная буква, кириллица, единицы — верный ответ засчитывается", () => {
  // Турецкий: iOS делает первую букву заглавной (ı → I).
  const fillEx = fill("Şu anda ne yap___?", ["ıyorsun"], "");
  assert.equal(checkAnswer(fillEx, "Iyorsun").correct, true);
  assert.equal(checkAnswer(fillEx, "ıyorsun.").correct, true);
  assert.equal(checkAnswer(fillEx, "iyorsun").correct, false, "гласная другая — ошибка");
  assert.equal(checkAnswer(fillEx, "uyorsun").correct, false);
  // Китайский: пиньинь с заглавной, без тонов или цифрами; иероглифы.
  const zh = tr("Я ученик", ["我是学生", "wǒ shì xuésheng"], "");
  for (const ok of ["Wǒ shì xuésheng.", "wo shi xuesheng", "wo3 shi4 xue2sheng", "我是学生。"]) assert.equal(checkAnswer(zh, ok).correct, true, ok);
  for (const bad of ["ni shi xuesheng", "我是老师", "wo shi laoshi"]) assert.equal(checkAnswer(zh, bad).correct, false, bad);
  // Английский: заглавная, точка, «умный» апостроф.
  const en = fill("I ___ a student", ["am"], "");
  assert.equal(checkAnswer(en, "Am.").correct, true);
  assert.equal(checkAnswer(en, "is").correct, false);
  // Математика: кириллическая «х», единицы, «и» между корнями.
  const ok = (u: string, e: string, mode: "number" | "expr" | "set" = "number") => checkMathAnswer(u, e, mode, []).ok;
  assert.ok(ok("х = 5", "5"));
  assert.ok(ok("(х+3)^2", "x^2+6x+9", "expr"));
  assert.ok(ok("3 и -4", "-4; 3", "set"));
  assert.ok(ok("x1=3; x2=-4", "-4; 3", "set"));
  assert.ok(ok("12 см", "12"));
  assert.ok(ok("45°", "45"));
  assert.ok(ok("$12", "12"));
  assert.ok(ok("12%", "12"));
  assert.ok(!ok("х = 6", "5"));
  assert.ok(!ok("13 см", "12"));
  assert.ok(!ok("3 и 4", "-4; 3", "set"));
  assert.ok(!ok("(х+3)^2", "x^2+9", "expr"));
});

test("каждое задание каталога принимает свой правильный ответ", () => {
  const ios = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replace(/'/g, "’") + ".";
  const bad: string[] = [];
  for (const r of ["english", "turkish", "chinese", "math"].flatMap((s) => allLessons(s as never))) {
    for (const ex of [...r.lesson.practice, ...r.lesson.quiz]) {
      const tries: UserAnswer[] =
        ex.kind === "choice" || ex.kind === "tone" ? [ex.answer]
        : ex.kind === "fill" || ex.kind === "translate" ? ex.answers.flatMap((a) => [a, ios(a)])
        : ex.kind === "order" ? [ex.tokens]
        : ex.kind === "match" ? [ex.pairs.map((p) => p[1])]
        : ex.kind === "math" ? [ex.answer, ...(ex.accept ?? [])]
        : [];
      for (const t of tries) if (checkAnswer(ex, t).correct !== true) bad.push(`${r.lesson.id}: ${JSON.stringify(t)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("словарь: ввод слова с iPhone", () => {
  assert.ok(wordMatches("Ilık", "ılık"));
  assert.ok(wordMatches("İyi", "iyi"));
  assert.ok(wordMatches("Teşekkür ederim.", "teşekkür ederim"));
  assert.ok(wordMatches("ni hao", "你好", "nǐ hǎo"));
  assert.ok(wordMatches("你好", "你好", "nǐ hǎo"));
  assert.ok(!wordMatches("ni men", "你好", "nǐ hǎo"));
  assert.ok(!wordMatches("tesekkur", "teşekkür"));
});
