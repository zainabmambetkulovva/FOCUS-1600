"use client";
/**
 * Действия учебной платформы: прогресс уроков, сдача тестов, навыки, журнал ошибок, словарь из уроков,
 * настройки обучения и обновление стандартных режимов. Всё пишется в IndexedDB + outbox (офлайн) и синхронизируется.
 */
import { db, getMeta, setMeta } from "./db";
import { getCreds, uuid } from "./device";
import { atomically, live, patch, put, putMany, remove, writeBatch, type BatchOp } from "./store";
import { assessmentById, exerciseById, lessonById, subjectOfLesson, getSubject, type AssessmentItem } from "../edu/catalog";
import { checkAnswer, expectedText, promptText, summarize, type UserAnswer } from "../edu/grade";
import { reviewError } from "../edu/srs";
import { diagnosticCandidates } from "../edu/progress";
import type { AssessmentDef, Exercise, SubjectId } from "../edu/types";
import { isGraded } from "../edu/types";
import type { AnswerRecord, ErrorEntry, LearningSettings, LessonProgress, WordLang } from "../types";
import { dateKey, MIN_MS } from "../time";
import { DEFAULT_TEMPLATES, LEGACY_TEMPLATE_SIGNATURES, templateItemsAsMinutes, templateSignature } from "../defaults";

/* ---------- Идентификаторы ---------- */

/** Короткий детерминированный хеш (FNV-1a) — для id, построенных из текста. */
export function shortHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

const lpId = (deviceId: string, lessonId: string) => `${deviceId}:lp:${lessonId}`;
const skillId = (deviceId: string, subject: string, skill: string) => `${deviceId}:sk:${subject}:${skill}`;
const errId = (deviceId: string, exerciseId: string) => `${deviceId}:err:${shortHash(exerciseId)}:${exerciseId.length}`;
export const learningSettingsIdFor = (deviceId: string) => `${deviceId}:learning`;

export const WORD_LANG: Record<SubjectId, WordLang> = { english: "en", turkish: "tr", chinese: "zh", math: "math" };
export const LANG_SUBJECT: Record<WordLang, SubjectId> = { en: "english", tr: "turkish", zh: "chinese", math: "math" };

/* ---------- Настройки обучения ---------- */

export const DEFAULT_LEARNING: Omit<LearningSettings, "id" | "updatedAt" | "deletedAt"> = {
  explainLang: "ru",
  ttsRate: 0.9,
  showPinyin: true,
  dailyNewWords: 10,
  subjectNotify: { english: true, turkish: true, chinese: true, math: true, cpp: true, vocab: true, errors: true, report: true },
  levels: {},
};

export async function getLearningSettings(): Promise<LearningSettings> {
  const { deviceId } = await getCreds();
  const id = learningSettingsIdFor(deviceId);
  const rec = await db().learningSettings.get(id);
  if (rec && !rec.deletedAt) return { ...DEFAULT_LEARNING, ...rec, subjectNotify: { ...DEFAULT_LEARNING.subjectNotify, ...rec.subjectNotify } };
  return { id, updatedAt: 0, deletedAt: null, ...DEFAULT_LEARNING };
}

export async function updateLearningSettings(changes: Partial<LearningSettings>) {
  const cur = await getLearningSettings();
  const next = { ...cur, ...changes };
  await put("learningSettings", {
    id: next.id,
    explainLang: next.explainLang,
    ttsRate: next.ttsRate,
    showPinyin: next.showPinyin,
    dailyNewWords: next.dailyNewWords,
    subjectNotify: next.subjectNotify,
    levels: next.levels,
  });
}

/* ---------- Прогресс уроков ---------- */

async function getLp(lessonId: string): Promise<{ id: string; rec: LessonProgress | undefined; subject: string }> {
  const { deviceId } = await getCreds();
  const id = lpId(deviceId, lessonId);
  const rec = await db().lessonProgress.get(id);
  return { id, rec: rec && !rec.deletedAt ? rec : undefined, subject: subjectOfLesson(lessonId) ?? "unknown" };
}

function blankLp(lessonId: string, subject: string): Omit<LessonProgress, "id" | "updatedAt" | "deletedAt"> {
  return {
    lessonId,
    subject,
    status: "learning",
    method: null,
    sections: [],
    bestScore: null,
    lastScore: null,
    attempts: 0,
    passedAt: null,
    timeSpentSec: 0,
    lastActivityDate: dateKey(Date.now()),
    homeworkDone: false,
    notes: null,
  };
}

/** Отметить раздел урока как изученный (и начать урок, если он ещё не начат). */
export async function markLessonSection(lessonId: string, section: string) {
  const { id, rec, subject } = await getLp(lessonId);
  const base = rec ?? { id, ...blankLp(lessonId, subject) };
  if (rec && rec.sections.includes(section)) return;
  await put("lessonProgress", {
    ...base,
    id,
    status: base.status === "passed" ? "passed" : "learning",
    sections: [...new Set([...(base.sections ?? []), section])],
    lastActivityDate: dateKey(Date.now()),
  });
}

export async function setLessonHomework(lessonId: string, done: boolean) {
  const { id, rec, subject } = await getLp(lessonId);
  const base = rec ?? { id, ...blankLp(lessonId, subject) };
  await put("lessonProgress", { ...base, id, homeworkDone: done, lastActivityDate: dateKey(Date.now()) });
}

export async function setLessonNotes(lessonId: string, notes: string) {
  const { id, rec, subject } = await getLp(lessonId);
  const base = rec ?? { id, ...blankLp(lessonId, subject) };
  await put("lessonProgress", { ...base, id, notes: notes.slice(0, 10000) || null });
}

/**
 * Учёт времени урока: прибавляется к уроку и записывается как учебная сессия предмета
 * (попадает в статистику учебного времени). Меньше минуты — не записывается в сессии.
 */
export async function addLessonTime(lessonId: string, seconds: number) {
  if (seconds < 5) return;
  const sec = Math.min(Math.round(seconds), 3 * 3600);
  const { id, rec, subject } = await getLp(lessonId);
  const base = rec ?? { id, ...blankLp(lessonId, subject) };
  const now = Date.now();
  const ref = lessonById(lessonId);
  await atomically(["lessonProgress", "studySession"], async () => {
    await put("lessonProgress", { ...base, id, timeSpentSec: (base.timeSpentSec ?? 0) + sec, lastActivityDate: dateKey(now) });
    if (sec >= 60) {
      await put("studySession", {
        subject,
        title: ref ? `Урок: ${ref.lesson.title}` : "Урок",
        mode: "manual",
        taskId: null,
        topicId: null,
        lessonId,
        status: "completed",
        startedAt: now - sec * 1000,
        endedAt: now,
        lastResumedAt: null,
        accumulatedMs: sec * 1000,
        plannedMinutes: Math.round(sec / 60),
        date: dateKey(now),
        questionsAttempted: null,
        questionsCorrect: null,
        notes: null,
      });
    }
  });
}

/** Сбросить урок (для повторного прохождения). История попыток сохраняется. */
export async function resetLesson(lessonId: string) {
  const { id, rec } = await getLp(lessonId);
  if (!rec) return;
  await patch("lessonProgress", id, { status: "learning", sections: [], passedAt: null, method: null });
}

/* ---------- Словарь из уроков ---------- */

/** Добавить слова урока в словарь (без дублей). Возвращает число добавленных слов. */
export async function addLessonWords(lessonId: string): Promise<number> {
  const ref = lessonById(lessonId);
  if (!ref?.lesson.words?.length) return 0;
  const { deviceId } = await getCreds();
  const language = WORD_LANG[ref.subject];
  const existing = live(await db().vocabularyWord.where("language").equals(language).toArray());
  const have = new Set(existing.map((w) => w.word.trim().toLowerCase()));
  const now = Date.now();
  const fresh = ref.lesson.words.filter((w) => !have.has(w.w.trim().toLowerCase()));
  if (!fresh.length) return 0;
  await putMany(
    "vocabularyWord",
    fresh.map((w) => ({
      id: `${deviceId}:w:${language}:${shortHash(w.w)}${w.w.length}`,
      language,
      category: ref.lesson.tags?.includes("sat") ? "sat" : ref.lesson.tags?.includes("it") ? "it" : ref.subject === "math" ? "math" : "general",
      word: w.w,
      definition: w.ru,
      translation: w.ru,
      translationKy: w.ky ?? null,
      pinyin: w.py ?? null,
      example: w.ex ?? null,
      exampleTranslation: w.exRu ?? null,
      favorite: false,
      source: "lesson" as const,
      lessonId,
      lastReviewedAt: null,
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      dueAt: now,
      learnedAt: null,
    })),
  );
  return fresh.length;
}

/* ---------- Тесты ---------- */

export interface SubmittedItem {
  item: AssessmentItem;
  answer: UserAnswer;
  /** Для открытых заданий: самооценка «выполнено по критериям» (не входит в процент). */
  selfOk?: boolean | null;
}

export interface SubmitResult {
  attemptId: string;
  scorePct: number;
  passed: boolean;
  correct: number;
  total: number;
  open: number;
  results: { id: string; correct: boolean | null; expected: string; given: string }[];
  addedWords: number;
  candidates: { lessonId: string; ok: boolean }[];
}

function answerToString(a: UserAnswer): string {
  if (a === null || a === undefined) return "";
  if (Array.isArray(a)) return a.join(" | ");
  return String(a);
}

/**
 * Сдать тест: оценка на клиенте, попытка, попытки заданий, навыки, журнал ошибок,
 * прогресс урока (для мини-теста), слова урока в словарь при зачёте. Всё — одной транзакцией.
 */
export async function submitAssessment(
  def: AssessmentDef,
  submitted: SubmittedItem[],
  startedAt: number,
  opts: { testOut?: boolean } = {},
): Promise<SubmitResult> {
  const { deviceId } = await getCreds();
  const now = Date.now();
  const date = dateKey(now);
  const graded = submitted.map((s) => ({ ...s, res: checkAnswer(s.item.ex, s.answer) }));
  const sum = summarize(graded.map((g) => g.res.correct));
  const passed = def.passPct > 0 ? sum.total > 0 && sum.pct >= def.passPct : true;
  const attemptId = uuid();
  const answers: AnswerRecord[] = graded.map((g) => ({ e: g.item.id, a: answerToString(g.answer).slice(0, 500), c: g.res.correct }));

  // Навыки: агрегируем по (предмет, навык) только автоматически проверенные задания.
  const skillDelta = new Map<string, { subject: string; skill: string; results: boolean[] }>();
  for (const g of graded) {
    if (g.res.correct === null) continue;
    const skill = g.item.ex.skill;
    if (!skill) continue;
    const subject = (g.item.lessonId && subjectOfLesson(g.item.lessonId)) || def.subject;
    const key = `${subject}:${skill}`;
    const cur = skillDelta.get(key) ?? { subject, skill, results: [] };
    cur.results.push(g.res.correct);
    skillDelta.set(key, cur);
  }

  let addedWords = 0;
  // Все записи — одной транзакцией (writeBatch ждёт только промисы Dexie внутри транзакции).
  const ops: BatchOp[] = [];
  ops.push({
    entity: "assessmentAttempt",
    id: attemptId,
    build: () => ({
      assessmentId: def.id,
      subject: def.subject,
      kind: def.kind,
      lessonId: def.lessonId ?? null,
      date,
      startedAt,
      finishedAt: now,
      durationSec: Math.max(0, Math.round((now - startedAt) / 1000)),
      total: sum.total,
      correct: sum.correct,
      scorePct: sum.pct,
      passed,
      answers,
    }),
  });
  for (const g of graded) {
    ops.push({
      entity: "exerciseAttempt",
      id: uuid(),
      build: () => ({
        attemptId,
        exerciseId: g.item.id,
        lessonId: g.item.lessonId,
        subject: def.subject,
        skill: g.item.ex.skill ?? null,
        kind: g.item.ex.kind,
        context: "assessment",
        answer: answerToString(g.answer).slice(0, 2000),
        correct: g.res.correct === true,
        date,
        at: now,
        durationSec: null,
      }),
    });
  }
  for (const d of skillDelta.values()) {
    ops.push({
      entity: "skillProgress",
      id: skillId(deviceId, d.subject, d.skill),
      build: (prev) => {
        const base = (prev as { correct: number; total: number; recent: boolean[] } | undefined) ?? { correct: 0, total: 0, recent: [] as boolean[] };
        return {
          subject: d.subject,
          skill: d.skill,
          correct: base.correct + d.results.filter(Boolean).length,
          total: base.total + d.results.length,
          recent: [...base.recent, ...d.results].slice(-20),
          lastAssessedAt: now,
        };
      },
    });
  }
  for (const g of graded) {
    if (g.res.correct === false) ops.push(errorOp({ deviceId, item: g.item, given: g.res.given, expected: g.res.expected, subject: def.subject, now }));
    // Верный ответ на задание из журнала ошибок продвигает его повторение.
    if (g.res.correct === true) {
      ops.push({
        entity: "errorJournal",
        id: errId(deviceId, g.item.id),
        build: (prev) => {
          const e = prev as unknown as ErrorEntry | undefined;
          if (!e || e.status === "fixed" || (e.nextReviewAt ?? 0) > now) return null;
          return { ...e, ...reviewError(e, true, now), reviewed: true };
        },
      });
    }
  }
  if (def.kind === "lesson_quiz" && def.lessonId) {
    const lessonId = def.lessonId;
    const subject = subjectOfLesson(lessonId) ?? "unknown";
    ops.push({
      entity: "lessonProgress",
      id: lpId(deviceId, lessonId),
      build: (prev) => {
        const base = (prev as unknown as LessonProgress | undefined) ?? { ...blankLp(lessonId, subject) };
        const wasPassed = base.status === "passed";
        return {
          ...base,
          status: wasPassed || passed ? "passed" : "learning",
          method: wasPassed ? base.method : passed ? (opts.testOut ? "test_out" : "lesson") : base.method,
          bestScore: Math.max(base.bestScore ?? 0, sum.pct),
          lastScore: sum.pct,
          attempts: (base.attempts ?? 0) + 1,
          passedAt: wasPassed ? base.passedAt : passed ? now : null,
          sections: [...new Set([...(base.sections ?? []), "quiz"])],
          lastActivityDate: date,
        };
      },
    });
  }
  await writeBatch(ops);

  if (def.kind === "lesson_quiz" && def.lessonId && passed) addedWords = await addLessonWords(def.lessonId);

  return {
    attemptId,
    scorePct: sum.pct,
    passed,
    correct: sum.correct,
    total: sum.total,
    open: sum.open,
    results: graded.map((g) => ({ id: g.item.id, correct: g.res.correct, expected: g.res.expected, given: g.res.given })),
    addedWords,
    candidates: def.kind === "diagnostic" ? diagnosticCandidates(def.diagnosticMap, graded.map((g) => g.res.correct)) : [],
  };
}

function errorOp(o: { deviceId: string; item: AssessmentItem; given: string; expected: string; subject: string; now: number }): BatchOp {
  const ex = o.item.ex;
  const subject = (o.item.lessonId && subjectOfLesson(o.item.lessonId)) || o.subject;
  const ref = o.item.lessonId ? lessonById(o.item.lessonId) : undefined;
  const explanation = ex.kind === "math" && ex.steps.length ? [...ex.steps, ex.explain].filter(Boolean).join("\n") : ex.explain;
  return {
    entity: "errorJournal",
    id: errId(o.deviceId, o.item.id),
    build: (raw) => {
      const prev = raw as unknown as ErrorEntry | undefined;
      if (prev) {
        return {
          ...prev,
          myAnswer: o.given.slice(0, 1000),
          status: "open",
          stage: 0,
          nextReviewAt: o.now + 86_400_000,
          occurrences: prev.occurrences + 1,
          fixedAt: null,
          reviewed: false,
          date: dateKey(o.now),
        };
      }
      return {
        date: dateKey(o.now),
        subject,
        section: subject === "math" ? "math" : subject === "english" && ref?.lesson.tags?.includes("sat") ? "rw" : null,
        topicId: null, // topicId ссылается на темы SAT (SATTopic); урок хранится в lessonId
        topicName: ex.topic ?? ref?.lesson.title ?? null,
        lessonId: o.item.lessonId,
        exerciseId: o.item.id,
        question: promptText(ex).slice(0, 4000),
        myAnswer: o.given.slice(0, 1000) || null,
        correctAnswer: o.expected.slice(0, 1000) || null,
        reason: "unknown",
        explanation: explanation?.slice(0, 4000) ?? null,
        difficulty: ex.difficulty ?? null,
        status: "open",
        stage: 0,
        nextReviewAt: o.now + 86_400_000,
        occurrences: 1,
        fixedAt: null,
        reviewed: false,
      };
    },
  };
}

/* ---------- Журнал ошибок ---------- */

/** Повторить ошибку: ответ проверяется заново, интервал 1 → 3 → 7 → 14 дней. */
export async function reviewErrorEntry(entry: ErrorEntry, ex: Exercise | undefined, answer: UserAnswer) {
  const now = Date.now();
  const res = ex ? checkAnswer(ex, answer) : { correct: null, given: answerToString(answer), expected: entry.correctAnswer ?? "" };
  if (res.correct === null) return res;
  await atomically(["errorJournal", "exerciseAttempt"], async () => {
    await patch("errorJournal", entry.id, { ...reviewError(entry, res.correct === true, now), reviewed: true, myAnswer: res.correct ? entry.myAnswer : res.given.slice(0, 1000) });
    if (entry.exerciseId) {
      await put("exerciseAttempt", {
        attemptId: null,
        exerciseId: entry.exerciseId,
        lessonId: entry.lessonId,
        subject: entry.subject,
        skill: ex?.skill ?? null,
        kind: ex?.kind ?? "manual",
        context: "review",
        answer: res.given.slice(0, 2000),
        correct: res.correct === true,
        date: dateKey(now),
        at: now,
        durationSec: null,
      });
    }
  });
  return res;
}

/** Самопроверка для ошибок без автопроверки (добавленных вручную). */
export async function selfReviewError(entry: ErrorEntry, ok: boolean) {
  await patch("errorJournal", entry.id, { ...reviewError(entry, ok, Date.now()), reviewed: true });
}

export async function setErrorReason(entry: ErrorEntry, reason: string) {
  await patch("errorJournal", entry.id, { reason });
}

export async function deleteError(id: string) {
  await remove("errorJournal", [id]);
}

/**
 * Однократная перепроверка журнала ошибок после исправления проверки ввода (iPhone: заглавная турецкая I,
 * пиньинь без тонов, кириллическая «х», единицы измерения). Записи, где сохранённый ответ на самом деле верен,
 * убираются из журнала. Остальные данные не меняются.
 */
export async function regradeErrorJournal(): Promise<number> {
  if (await getMeta<boolean>("regradeInputV1")) return 0;
  const open = live(await db().errorJournal.toArray()).filter((e) => e.status !== "fixed" && e.exerciseId && e.myAnswer);
  const wrong: string[] = [];
  for (const e of open) {
    const ex = errorExercise(e);
    if (!ex || !["fill", "translate", "dictation", "math"].includes(ex.kind)) continue;
    if (checkAnswer(ex, e.myAnswer!).correct === true) wrong.push(e.id);
  }
  if (wrong.length) await remove("errorJournal", wrong);
  await setMeta("regradeInputV1", true);
  return wrong.length;
}

export function errorExercise(entry: ErrorEntry): Exercise | undefined {
  return entry.exerciseId ? exerciseById(entry.exerciseId)?.ex : undefined;
}

/* ---------- Практика ---------- */

/** Записать попытку задания практики (на навыки и журнал ошибок не влияет — это обучение). */
export async function logPractice(exerciseIdStr: string, ex: Exercise, lessonId: string | null, subject: string, answer: UserAnswer, correct: boolean) {
  if (!isGraded(ex)) return;
  const now = Date.now();
  await put("exerciseAttempt", {
    attemptId: null,
    exerciseId: exerciseIdStr,
    lessonId,
    subject,
    skill: ex.skill ?? null,
    kind: ex.kind,
    context: "practice",
    answer: answerToString(answer).slice(0, 2000),
    correct,
    date: dateKey(now),
    at: now,
    durationSec: null,
  });
}

/* ---------- Ручной уровень ---------- */

export async function setDiagnosedLevel(subject: SubjectId, level: string | null) {
  const cur = await getLearningSettings();
  const levels = { ...cur.levels };
  if (level) levels[subject] = level;
  else delete levels[subject];
  await updateLearningSettings({ levels });
}

/** Начальная диагностика турецкого (письменная, проведена до приложения) — честная запись как есть. */
export async function recordTurkishInitialDiagnostic() {
  if (await getMeta<boolean>("trInitialDiag")) return;
  const def = assessmentById("tr-diagnostic");
  const { deviceId } = await getCreds();
  const id = `${deviceId}:tr-initial-diag`;
  const existing = await db().assessmentAttempt.get(id);
  if (!existing && def) {
    const now = Date.now();
    await put("assessmentAttempt", {
      id,
      assessmentId: "tr-initial-written",
      subject: "turkish",
      kind: "diagnostic",
      lessonId: null,
      date: dateKey(now),
      startedAt: now,
      finishedAt: now,
      durationSec: 0,
      total: 8,
      correct: 2,
      scorePct: 25,
      passed: false,
      // 2 верно, 5 частично (не засчитаны), 1 неверно. Аудирование и говорение не проверялись.
      answers: [
        ...Array.from({ length: 2 }, (_, i) => ({ e: `tr-initial-written:i${i}`, a: "верно", c: true })),
        ...Array.from({ length: 5 }, (_, i) => ({ e: `tr-initial-written:i${i + 2}`, a: "частично", c: false })),
        { e: "tr-initial-written:i7", a: "неверно", c: false },
      ],
    });
  }
  await setMeta("trInitialDiag", true);
}

/* ---------- Обновление стандартных режимов ---------- */

/**
 * Режимы A–D версии 1, которые пользователь не менял (подпись совпадает со стандартной), заменяются
 * новыми режимами с образовательной программой. Изменённые пользователем режимы не трогаются.
 * Уже созданные планы дней — снимки, поэтому история не меняется.
 */
export async function upgradeLegacyTemplates(): Promise<string[]> {
  if (await getMeta<boolean>("templatesV2")) return [];
  const upgraded: string[] = [];
  const templates = live(await db().scheduleTemplate.toArray());
  for (const t of templates) {
    const legacy = LEGACY_TEMPLATE_SIGNATURES[t.code];
    const seed = DEFAULT_TEMPLATES.find((d) => d.code === t.code);
    if (!legacy || !seed) continue;
    const items = live(await db().scheduleItem.where("templateId").equals(t.id).toArray());
    if (templateSignature(items) !== legacy) continue;
    await atomically(["scheduleTemplate", "scheduleItem"], async () => {
      await remove("scheduleItem", items.map((i) => i.id));
      await putMany("scheduleItem", templateItemsAsMinutes(seed).map((it) => ({ id: uuid(), templateId: t.id, ...it })));
      await patch("scheduleTemplate", t.id, { name: seed.name, description: seed.description });
    });
    upgraded.push(t.code);
  }
  await setMeta("templatesV2", true);
  return upgraded;
}

/* ---------- Сводки ---------- */

export function subjectTitle(id: string): string {
  return getSubject(id)?.titleRu ?? (id === "cpp" ? "C++" : id === "ort" ? "ОРТ" : id);
}

export { expectedText };
export const MINUTE = MIN_MS;
