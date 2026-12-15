import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { HttpError } from "./auth";
import { SECTION_TEST, TOPIC_TEST } from "../ort/content/tests";
import { gradeAttempt, pickFromPool, type GradeQuestion } from "../ort/report";
import type { OrtAnswer, OrtLang, OrtTestKind, PublicPassage, PublicQuestion, QuestionText, TestPart } from "../ort/types";
import { ORT_LANGS } from "../ort/types";

/**
 * ОРТ на сервере: каталог, отбор заданий, сохранение ответов, проверка и отчёт.
 * Правильные ответы и объяснения покидают сервер только в завершённой попытке.
 */

/** Запас после дедлайна на сетевую задержку при автосдаче. */
const GRACE_MS = 90_000;
/** Типы тестов, которые проводятся только при полностью наполненном банке. */
const STRICT_KINDS = new Set<OrtTestKind>(["diagnostic", "mock_main", "mock_state", "mock_subject"]);
const MIN_FLEX = 3;

type QText = Partial<Record<OrtLang, QuestionText>>;

export interface ResolvedTest {
  id: string;
  kind: OrtTestKind;
  subjectId: string | null;
  titleRu: string;
  titleKy: string;
  descriptionRu: string;
  descriptionKy: string;
  parts: TestPart[];
  minutes: number | null;
  verified: boolean;
  year: number | null;
  sourceNote: string;
}

interface StoredSlot {
  id: string;
  lang: OrtLang;
  p: number;
}

const langOrder = (lang: OrtLang): OrtLang[] => [lang, ...ORT_LANGS.filter((l) => l !== lang)];
const pickLang = (text: QText, lang: OrtLang): OrtLang | null => langOrder(lang).find((l) => text[l]) ?? null;

/* ---------------- Каталог ---------------- */

export async function getCatalog() {
  const [subjects, sections, topics, lessons, tests, counts] = await Promise.all([
    prisma.ortSubject.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    prisma.ortSection.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    prisma.ortTopic.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    prisma.ortLesson.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" }, select: { id: true, topicId: true, titleRu: true, titleKy: true, starter: true, minutes: true, body: true } }),
    prisma.ortTest.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    prisma.ortQuestion.groupBy({ by: ["topicId"], where: { published: true }, _count: { _all: true } }),
  ]);
  const bank: Record<string, number> = {};
  for (const c of counts) bank[c.topicId] = c._count._all;
  return {
    subjects: subjects.map(({ id, kind, titleRu, titleKy, descriptionRu, descriptionKy, icon, color, langs }) => ({ id, kind, titleRu, titleKy, descriptionRu, descriptionKy, icon, color, langs })),
    sections: sections.map(({ id, subjectId, titleRu, titleKy, descriptionRu, descriptionKy }) => ({ id, subjectId, titleRu, titleKy, descriptionRu, descriptionKy })),
    topics: topics.map(({ id, subjectId, sectionId, titleRu, titleKy, descriptionRu, descriptionKy, prerequisites }) => ({ id, subjectId, sectionId, titleRu, titleKy, descriptionRu, descriptionKy, prerequisites, bank: bank[id] ?? 0 })),
    lessons: lessons.map((l) => ({ id: l.id, topicId: l.topicId, titleRu: l.titleRu, titleKy: l.titleKy, starter: l.starter, minutes: l.minutes, langs: Object.keys((l.body ?? {}) as object) })),
    tests: tests.map((t) => {
      const r = toResolved(t);
      return {
        id: r.id, kind: r.kind, subjectId: r.subjectId, titleRu: r.titleRu, titleKy: r.titleKy, descriptionRu: r.descriptionRu, descriptionKy: r.descriptionKy,
        minutes: totalMinutes(r), count: r.parts.reduce((s, p) => s + p.count, 0), verified: r.verified, year: r.year, sourceNote: r.sourceNote,
        parts: r.parts.map((p) => ({ titleRu: p.titleRu, titleKy: p.titleKy, count: p.count, minutes: p.minutes, sectionId: p.sectionId ?? null, subjectId: p.subjectId ?? null })),
      };
    }),
  };
}

export async function getLesson(id: string) {
  const l = await prisma.ortLesson.findFirst({ where: { id, published: true } });
  if (!l) throw new HttpError(404, "Урок не найден");
  return { id: l.id, topicId: l.topicId, titleRu: l.titleRu, titleKy: l.titleKy, starter: l.starter, minutes: l.minutes, body: l.body };
}

/* ---------------- Тесты ---------------- */

function toResolved(t: { id: string; kind: string; subjectId: string | null; titleRu: string; titleKy: string; config: unknown; verified: boolean; year: number | null; sourceNote: string }): ResolvedTest {
  const c = (t.config ?? {}) as { descriptionRu?: string; descriptionKy?: string; parts?: TestPart[]; minutes?: number | null };
  return { id: t.id, kind: t.kind as OrtTestKind, subjectId: t.subjectId, titleRu: t.titleRu, titleKy: t.titleKy, descriptionRu: c.descriptionRu ?? "", descriptionKy: c.descriptionKy ?? "", parts: c.parts ?? [], minutes: c.minutes ?? null, verified: t.verified, year: t.year, sourceNote: t.sourceNote };
}

export function totalMinutes(t: ResolvedTest): number | null {
  if (t.minutes) return t.minutes;
  const parts = t.parts.map((p) => p.minutes);
  return parts.every((m) => m) ? parts.reduce<number>((s, m) => s + (m ?? 0), 0) : null;
}

/** Тест из базы или автоматический тест по теме / разделу: topic-<id>, section-<id>. */
export async function resolveTest(testId: string): Promise<ResolvedTest> {
  const row = await prisma.ortTest.findFirst({ where: { id: testId, published: true } });
  if (row) return toResolved(row);
  const m = /^(topic|section)-([a-z0-9][a-z0-9_-]{0,79})$/.exec(testId);
  if (m?.[1] === "topic") {
    const t = await prisma.ortTopic.findFirst({ where: { id: m[2], published: true } });
    if (t)
      return {
        id: testId, kind: "topic", subjectId: t.subjectId, titleRu: `Тест по теме: ${t.titleRu}`, titleKy: `Тема боюнча тест: ${t.titleKy}`, descriptionRu: "", descriptionKy: "",
        parts: [{ titleRu: t.titleRu, titleKy: t.titleKy, topicIds: [t.id], count: TOPIC_TEST.count, minutes: null }], minutes: TOPIC_TEST.minutes, verified: false, year: null, sourceNote: "Структура FOCUS 1600",
      };
  }
  if (m?.[1] === "section") {
    const s = await prisma.ortSection.findFirst({ where: { id: m[2], published: true } });
    if (s)
      return {
        id: testId, kind: "section", subjectId: s.subjectId, titleRu: `Тест по разделу: ${s.titleRu}`, titleKy: `Бөлүм боюнча тест: ${s.titleKy}`, descriptionRu: "", descriptionKy: "",
        parts: [{ titleRu: s.titleRu, titleKy: s.titleKy, sectionId: s.id, count: SECTION_TEST.count, minutes: null }], minutes: SECTION_TEST.minutes, verified: false, year: null, sourceNote: "Структура FOCUS 1600",
      };
  }
  throw new HttpError(404, "Тест не найден или скрыт");
}

type BankRow = { id: string; topicId: string; passageId: string | null; text: QText; subjectId?: string };

async function selectQuestions(deviceId: string, test: ResolvedTest, lang: OrtLang) {
  const strict = STRICT_KINDS.has(test.kind);
  // Сколько раз ученик уже видел задание (чтобы реже повторять).
  const past = await prisma.ortAttempt.findMany({ where: { deviceId, deletedAt: null }, select: { questionIds: true }, orderBy: { startedAt: "desc" }, take: 50 });
  const seen = new Map<string, number>();
  for (const a of past) for (const s of (a.questionIds as unknown as StoredSlot[]) ?? []) seen.set(s.id, (seen.get(s.id) ?? 0) + 1);

  const chosen: StoredSlot[] = [];
  const used = new Set<string>();
  const shortage: { titleRu: string; titleKy: string; need: number; have: number }[] = [];
  const seed = randomInt(1, 2 ** 31);
  const [subjRows, secRows] = await Promise.all([
    prisma.ortSubject.findMany({ select: { id: true, langs: true } }),
    prisma.ortSection.findMany({ select: { id: true, subjectId: true } }),
  ]);
  const subjLangs = new Map(subjRows.map((r) => [r.id, r.langs as OrtLang[]]));
  const sectionSubject = new Map(secRows.map((r) => [r.id, r.subjectId]));

  for (const [p, part] of test.parts.entries()) {
    let rows: BankRow[];
    if (part.questionIds?.length) {
      const found = (await prisma.ortQuestion.findMany({ where: { id: { in: part.questionIds }, published: true }, select: { id: true, topicId: true, passageId: true, text: true, subjectId: true } })) as unknown as BankRow[];
      const byId = new Map(found.map((r) => [r.id, r]));
      rows = part.questionIds.map((id) => byId.get(id)).filter((r): r is BankRow => !!r && !used.has(r.id));
    } else {
      const where: Record<string, unknown> = { published: true };
      if (part.topicIds?.length) where.topicId = { in: part.topicIds };
      if (part.sectionId) where.sectionId = part.sectionId;
      if (part.subjectId) where.subjectId = part.subjectId;
      if (!part.topicIds?.length && !part.sectionId && !part.subjectId && test.subjectId) where.subjectId = test.subjectId;
      rows = ((await prisma.ortQuestion.findMany({ where, select: { id: true, topicId: true, passageId: true, text: true, subjectId: true }, orderBy: { id: "asc" } })) as unknown as BankRow[]).filter((r) => !used.has(r.id));
    }
    // Язык заданий: если предмет ведётся на языке ученика — только этот язык (не смешиваем ru и ky в одном тесте);
    // если нет (гос. язык, английский, кыргызская/русская литература) — язык самого предмета.
    const subjectLangs = subjectLangsOf(part, test, rows, sectionSubject, subjLangs);
    const pool = subjectLangs.includes(lang) ? rows.filter((r) => r.text[lang]) : rows;
    let ids: string[];
    if (part.questionIds?.length) ids = pool.slice(0, part.count).map((r) => r.id);
    else ids = pickFromPool(pool.map((r) => ({ id: r.id, topicId: r.topicId, passageId: r.passageId, seen: seen.get(r.id) ?? 0 })), part.count, seed + p);
    if (ids.length < part.count) shortage.push({ titleRu: part.titleRu, titleKy: part.titleKy, need: part.count, have: ids.length });
    const rowById = new Map(rows.map((r) => [r.id, r]));
    // Задания одного текста — подряд, в порядке номеров.
    const ordered = groupPassages(ids.map((id) => rowById.get(id)!));
    for (const r of ordered) {
      used.add(r.id);
      chosen.push({ id: r.id, lang: pickLang(r.text, lang)!, p });
    }
  }
  if (strict && shortage.length) {
    throw new HttpError(
      409,
      `Тест пока недоступен: банк заданий не наполнен (${shortage.map((s) => `«${s.titleRu}»: ${s.have} из ${s.need}`).join("; ")}). Задания добавляются в админ-панели.`,
    );
  }
  if (chosen.length < Math.min(MIN_FLEX, test.parts.reduce((s, p) => s + p.count, 0))) {
    throw new HttpError(409, `В банке слишком мало заданий для этого теста (${chosen.length}). Задания добавляются в админ-панели.`);
  }
  return { slots: chosen, shortened: shortage.length > 0 };
}

/** Языки предмета, к которому относится часть теста. */
function subjectLangsOf(part: TestPart, test: ResolvedTest, rows: BankRow[], sectionSubject: Map<string, string>, subjLangs: Map<string, OrtLang[]>): OrtLang[] {
  const subjectId = part.subjectId ?? (part.sectionId ? sectionSubject.get(part.sectionId) : undefined) ?? test.subjectId ?? (rows[0] as BankRow & { subjectId?: string })?.subjectId;
  return (subjectId && subjLangs.get(subjectId)) || [...ORT_LANGS];
}

function groupPassages(rows: BankRow[]): BankRow[] {
  const out: BankRow[] = [];
  const done = new Set<string>();
  for (const r of rows) {
    if (done.has(r.id)) continue;
    if (!r.passageId) {
      out.push(r);
      done.add(r.id);
      continue;
    }
    const group = rows.filter((x) => x.passageId === r.passageId).sort((a, b) => a.id.localeCompare(b.id));
    for (const g of group) {
      if (done.has(g.id)) continue;
      out.push(g);
      done.add(g.id);
    }
  }
  return out;
}

/** Публичная часть попытки: задания без правильных ответов. */
async function publicPayload(slots: StoredSlot[]) {
  const qs = await prisma.ortQuestion.findMany({ where: { id: { in: slots.map((s) => s.id) } }, select: { id: true, sectionId: true, topicId: true, passageId: true, difficulty: true, text: true } });
  const byId = new Map(qs.map((q) => [q.id, q]));
  const questions: PublicQuestion[] = [];
  for (const s of slots) {
    const q = byId.get(s.id);
    if (!q) continue;
    const text = q.text as unknown as QText;
    const l = text[s.lang] ? s.lang : pickLang(text, s.lang);
    if (!l) continue;
    questions.push({ id: q.id, sectionId: q.sectionId, topicId: q.topicId, passageId: q.passageId, difficulty: q.difficulty, lang: l, stem: text[l]!.stem, options: text[l]!.options });
  }
  const pids = [...new Set(questions.map((q) => q.passageId).filter((p): p is string => !!p))];
  const passages: PublicPassage[] = pids.length ? (await prisma.ortPassage.findMany({ where: { id: { in: pids } }, select: { id: true, title: true, text: true } })) : [];
  return { questions, passages };
}

const answersSchema = z
  .array(
    z.object({
      q: z.string().max(80),
      a: z.number().int().min(0).max(5).nullable(),
      f: z.boolean().optional(),
      t: z.number().int().min(0).max(36_000).optional(),
    }),
  )
  .max(300);

export function parseAnswers(v: unknown): OrtAnswer[] {
  const r = answersSchema.safeParse(v ?? []);
  if (!r.success) throw new HttpError(400, "Неверный формат ответов");
  return r.data;
}

function attemptMeta(a: { id: string; testId: string; kind: string; subjectId: string | null; lang: string; status: string; startedAt: Date; deadlineAt: Date | null; finishedAt: Date | null }, test: ResolvedTest | null, slots: StoredSlot[]) {
  const parts = (test?.parts ?? []).map((p, i) => ({ titleRu: p.titleRu, titleKy: p.titleKy, minutes: p.minutes, count: slots.filter((s) => s.p === i).length }));
  return {
    id: a.id, testId: a.testId, kind: a.kind, subjectId: a.subjectId, lang: a.lang, status: a.status,
    startedAt: a.startedAt.getTime(), deadlineAt: a.deadlineAt?.getTime() ?? null, finishedAt: a.finishedAt?.getTime() ?? null,
    title: test ? { ru: test.titleRu, ky: test.titleKy } : null, verified: test?.verified ?? false, sourceNote: test?.sourceNote ?? "", parts,
  };
}

export async function startAttempt(deviceId: string, testId: string, langRaw: unknown) {
  const lang = (ORT_LANGS as readonly string[]).includes(String(langRaw)) ? (langRaw as OrtLang) : "ru";
  const test = await resolveTest(testId);
  // Незавершённая попытка этого теста продолжается, а не создаётся заново.
  const open = await prisma.ortAttempt.findFirst({ where: { deviceId, testId, status: "in_progress", deletedAt: null }, orderBy: { startedAt: "desc" } });
  if (open) {
    if (!open.deadlineAt || open.deadlineAt.getTime() + GRACE_MS > Date.now()) return getAttempt(deviceId, open.id);
    await finishAttempt(deviceId, open.id, null);
  }
  const { slots, shortened } = await selectQuestions(deviceId, test, lang);
  const minutes = totalMinutes(test);
  const now = new Date();
  const row = await prisma.ortAttempt.create({
    data: {
      id: `ort-${randomUUID()}`, deviceId, testId: test.id, kind: test.kind, subjectId: test.subjectId, lang, status: "in_progress",
      questionIds: slots as never, answers: [], startedAt: now, deadlineAt: minutes ? new Date(now.getTime() + minutes * 60_000) : null,
      total: slots.length, clientUpdatedAt: now,
    },
  });
  return { attempt: { ...attemptMeta(row, test, slots), answers: [] as OrtAnswer[], shortened }, ...(await publicPayload(slots)) };
}

async function loadOwned(deviceId: string, id: string) {
  const a = await prisma.ortAttempt.findFirst({ where: { id, deviceId, deletedAt: null } });
  if (!a) throw new HttpError(404, "Попытка не найдена");
  return a;
}

function mergeAnswers(slots: StoredSlot[], prev: OrtAnswer[], next: OrtAnswer[]): OrtAnswer[] {
  const allowed = new Set(slots.map((s) => s.id));
  const map = new Map(prev.map((a) => [a.q, a]));
  for (const a of next) if (allowed.has(a.q)) map.set(a.q, a);
  return slots.map((s) => map.get(s.id)).filter((a): a is OrtAnswer => !!a);
}

export async function saveAnswers(deviceId: string, id: string, answers: OrtAnswer[]) {
  const a = await loadOwned(deviceId, id);
  if (a.status !== "in_progress") throw new HttpError(409, "Тест уже завершён");
  if (a.deadlineAt && a.deadlineAt.getTime() + GRACE_MS < Date.now()) {
    await finishAttempt(deviceId, id, null);
    throw new HttpError(409, "Время теста истекло — тест завершён автоматически");
  }
  const slots = a.questionIds as unknown as StoredSlot[];
  const merged = mergeAnswers(slots, (a.answers as unknown as OrtAnswer[]) ?? [], answers);
  await prisma.ortAttempt.update({ where: { id }, data: { answers: merged as never, clientUpdatedAt: new Date() } });
  return { saved: merged.length, serverTime: Date.now() };
}

/** Завершение: проверка ответов, отчёт. Ответы после дедлайна (с запасом) не принимаются. */
export async function finishAttempt(deviceId: string, id: string, answers: OrtAnswer[] | null) {
  const a = await loadOwned(deviceId, id);
  if (a.status === "finished") return getAttempt(deviceId, id);
  const slots = a.questionIds as unknown as StoredSlot[];
  const late = !!a.deadlineAt && a.deadlineAt.getTime() + GRACE_MS < Date.now();
  const finalAnswers = answers && !late ? mergeAnswers(slots, (a.answers as unknown as OrtAnswer[]) ?? [], answers) : ((a.answers as unknown as OrtAnswer[]) ?? []);
  const test = await resolveTest(a.testId).catch(() => null);

  const qs = await prisma.ortQuestion.findMany({ where: { id: { in: slots.map((s) => s.id) } } });
  const questions = new Map<string, GradeQuestion>();
  for (const q of qs) {
    const text = q.text as unknown as QText;
    const slot = slots.find((s) => s.id === q.id)!;
    const l = text[slot.lang] ? slot.lang : pickLang(text, slot.lang);
    if (!l) continue;
    questions.set(q.id, { id: q.id, sectionId: q.sectionId, topicId: q.topicId, passageId: q.passageId, difficulty: q.difficulty, correct: q.correct, stem: text[l]!.stem, options: text[l]!.options, explanation: text[l]!.explanation });
  }
  const topicRows = await prisma.ortTopic.findMany({ where: { id: { in: [...new Set(qs.map((q) => q.topicId))] } }, select: { id: true, titleRu: true, titleKy: true, sectionId: true, prerequisites: true } });
  const now = new Date();
  const end = late && a.deadlineAt ? a.deadlineAt : now;
  const spent = (end.getTime() - a.startedAt.getTime()) / 1000;
  const parts = test?.parts.length ? test.parts : [{ titleRu: "Тест", titleKy: "Тест" }];
  const g = gradeAttempt({ slots, questions, answers: finalAnswers, parts, topics: new Map(topicRows.map((t) => [t.id, t])), timeSpentSec: spent });

  // Условное обновление: если две вкладки сдают одновременно, отчёт запишется один раз.
  const upd = await prisma.ortAttempt.updateMany({
    where: { id, deviceId, status: "in_progress" },
    data: {
      status: "finished", answers: finalAnswers as never, finishedAt: now, durationSec: Math.round(spent), total: g.total, correct: g.correct,
      scorePct: g.report.pct, report: g.report as never, review: g.review as never, clientUpdatedAt: now,
    },
  });
  if (!upd.count) return getAttempt(deviceId, id);
  return getAttempt(deviceId, id);
}

export async function getAttempt(deviceId: string, id: string) {
  let a = await loadOwned(deviceId, id);
  if (a.status === "in_progress" && a.deadlineAt && a.deadlineAt.getTime() + GRACE_MS < Date.now()) {
    await finishAttempt(deviceId, id, null);
    a = await loadOwned(deviceId, id);
  }
  const slots = a.questionIds as unknown as StoredSlot[];
  const test = await resolveTest(a.testId).catch(() => null);
  const meta = attemptMeta(a, test, slots);
  if (a.status !== "finished") {
    return { attempt: { ...meta, answers: (a.answers as unknown as OrtAnswer[]) ?? [], shortened: false }, ...(await publicPayload(slots)) };
  }
  const review = (a.review as unknown as { passageId: string | null }[]) ?? [];
  const pids = [...new Set(review.map((r) => r.passageId).filter((p): p is string => !!p))];
  const passages = pids.length ? await prisma.ortPassage.findMany({ where: { id: { in: pids } }, select: { id: true, title: true, text: true } }) : [];
  return {
    attempt: { ...meta, answers: (a.answers as unknown as OrtAnswer[]) ?? [], total: a.total, correct: a.correct, scorePct: a.scorePct, durationSec: a.durationSec, report: a.report, review: a.review, shortened: false },
    passages,
  };
}
