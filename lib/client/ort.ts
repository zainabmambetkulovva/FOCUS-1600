"use client";
/**
 * ОРТ на устройстве: профиль и языки, запросы к серверу тестов, пересчёт освоения тем, журнал ошибок.
 * Попытки тестов пишет только сервер — здесь они лишь кешируются для работы без сети.
 */
import { db } from "./db";
import { getCreds } from "./device";
import { live, put, writeBatch, type BatchOp } from "./store";
import { api, syncNow } from "./sync";
import { dateKey } from "../time";
import { computeAllMastery, type Evidence } from "../ort/mastery";
import type { ErrorEntry, OrtAttemptRecord, OrtPracticeRecord, StudentProfile, TopicMasteryRecord } from "../types";
import type { LessonBody, OrtAnswer, OrtLang, OrtReport, OrtReviewItem, OrtTestKind, PublicPassage, PublicQuestion, UiLang } from "../ort/types";

/* ---------- Каталог (с сервера; кешируется на устройстве для офлайна) ---------- */

export interface CatSubject { id: string; kind: "main" | "state" | "subject"; titleRu: string; titleKy: string; descriptionRu: string; descriptionKy: string; icon: string; color: string; langs: OrtLang[] }
export interface CatSection { id: string; subjectId: string; titleRu: string; titleKy: string; descriptionRu: string; descriptionKy: string }
export interface CatTopic { id: string; subjectId: string; sectionId: string; titleRu: string; titleKy: string; descriptionRu: string; descriptionKy: string; prerequisites: string[]; bank: number }
export interface CatLesson { id: string; topicId: string; titleRu: string; titleKy: string; starter: boolean; minutes: number; langs: string[] }
export interface CatTest {
  id: string; kind: OrtTestKind; subjectId: string | null; titleRu: string; titleKy: string; descriptionRu: string; descriptionKy: string;
  minutes: number | null; count: number; verified: boolean; year: number | null; sourceNote: string;
  parts: { titleRu: string; titleKy: string; count: number; minutes: number | null; sectionId: string | null; subjectId: string | null }[];
}
export interface OrtCatalog { subjects: CatSubject[]; sections: CatSection[]; topics: CatTopic[]; lessons: CatLesson[]; tests: CatTest[] }

const CATALOG_KEY = "ort:catalog";

export async function loadCatalog(): Promise<{ catalog: OrtCatalog | null; offline: boolean }> {
  try {
    const catalog = await api<OrtCatalog>("/api/ort/catalog");
    try {
      localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog));
    } catch {
      /* хранилище переполнено — работаем без кеша */
    }
    return { catalog, offline: false };
  } catch {
    try {
      const raw = localStorage.getItem(CATALOG_KEY);
      return { catalog: raw ? (JSON.parse(raw) as OrtCatalog) : null, offline: true };
    } catch {
      return { catalog: null, offline: true };
    }
  }
}

export interface OrtLessonFull { id: string; topicId: string; titleRu: string; titleKy: string; starter: boolean; minutes: number; body: { ru?: LessonBody; ky?: LessonBody } }

export async function loadLesson(id: string): Promise<OrtLessonFull> {
  const key = `ort:lesson:${id}`;
  try {
    const l = await api<OrtLessonFull>(`/api/ort/lesson?id=${encodeURIComponent(id)}`);
    try {
      localStorage.setItem(key, JSON.stringify(l));
    } catch {
      /* без кеша */
    }
    return l;
  } catch (e) {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as OrtLessonFull;
    throw e;
  }
}

/* ---------- Профиль и языки ---------- */

export const profileId = (deviceId: string) => `${deviceId}:profile`;

export const DEFAULT_PROFILE: Omit<StudentProfile, "id" | "updatedAt" | "deletedAt"> = {
  firstName: "", lastName: "", birthDate: null, school: "", grade: "", email: "",
  directions: [], uiLang: "ru", explainLang: "ru", taskLang: "ru", ortSubjects: [], studySubjects: ["*"],
};

export async function getProfile(): Promise<StudentProfile> {
  const { deviceId } = await getCreds();
  const p = await db().studentProfile.get(profileId(deviceId));
  return p && !p.deletedAt ? { ...DEFAULT_PROFILE, ...p } : ({ id: profileId(deviceId), ...DEFAULT_PROFILE, updatedAt: 0, deletedAt: null } as StudentProfile);
}

export async function saveProfile(changes: Partial<StudentProfile>) {
  const cur = await getProfile();
  const next = { ...cur, ...changes };
  const { id, updatedAt: _u, deletedAt: _d, ...rest } = next;
  void _u;
  void _d;
  await put("studentProfile", { id, ...rest });
}

/* ---------- Попытки тестов ---------- */

export interface AttemptMeta {
  id: string; testId: string; kind: OrtTestKind; subjectId: string | null; lang: OrtLang; status: "in_progress" | "finished";
  startedAt: number; deadlineAt: number | null; finishedAt: number | null; title: { ru: string; ky: string } | null;
  verified: boolean; sourceNote: string; parts: { titleRu: string; titleKy: string; minutes: number | null; count: number }[];
  answers: OrtAnswer[]; shortened: boolean;
  total?: number; correct?: number; scorePct?: number | null; durationSec?: number | null; report?: OrtReport | null; review?: OrtReviewItem[] | null;
}
export interface AttemptPayload { attempt: AttemptMeta; questions?: PublicQuestion[]; passages: PublicPassage[] }

export async function startTest(testId: string, lang: OrtLang): Promise<AttemptPayload> {
  return api<AttemptPayload>("/api/ort/attempt", { method: "POST", body: JSON.stringify({ action: "start", testId, lang }) });
}

export async function getAttemptRemote(id: string): Promise<AttemptPayload> {
  return api<AttemptPayload>(`/api/ort/attempt?id=${encodeURIComponent(id)}`);
}

export async function saveTestAnswers(id: string, answers: OrtAnswer[]) {
  return api<{ saved: number }>("/api/ort/attempt", { method: "POST", body: JSON.stringify({ action: "save", id, answers }) });
}

/** Сдача теста: проверка на сервере, затем — локальные выводы (освоение тем, журнал ошибок). */
export async function submitTest(id: string, answers: OrtAnswer[]): Promise<AttemptPayload> {
  const res = await api<AttemptPayload>("/api/ort/attempt", { method: "POST", body: JSON.stringify({ action: "submit", id, answers }) });
  await cacheAttempt(res.attempt);
  await afterFinished(res.attempt);
  void syncNow().catch(() => undefined);
  return res;
}

/** Кеш завершённой попытки до прихода синхронизации (updatedAt = 0: данные сервера всегда важнее). */
async function cacheAttempt(a: AttemptMeta) {
  if (a.status !== "finished") return;
  const existing = await db().ortAttempt.get(a.id);
  if (existing) return;
  const rec: OrtAttemptRecord = {
    id: a.id, testId: a.testId, kind: a.kind, subjectId: a.subjectId, lang: a.lang, status: a.status,
    questionIds: [], answers: a.answers, startedAt: a.startedAt, deadlineAt: a.deadlineAt, finishedAt: a.finishedAt,
    durationSec: a.durationSec ?? null, total: a.total ?? 0, correct: a.correct ?? 0, scorePct: a.scorePct ?? null,
    report: a.report ?? null, review: a.review ?? null, updatedAt: 0, deletedAt: null,
  } as OrtAttemptRecord;
  await db().ortAttempt.put(rec);
}

async function afterFinished(a: AttemptMeta) {
  await recordErrors(a);
  await recomputeMastery();
}

/* ---------- Журнал ошибок ---------- */

const errId = (deviceId: string, qid: string) => `${deviceId}:err:ort:${qid}`;

async function recordErrors(a: AttemptMeta) {
  if (!a.review?.length) return;
  const { deviceId } = await getCreds();
  const now = Date.now();
  const topicName = new Map<string, string>();
  const cat = cachedCatalog();
  for (const t of cat?.topics ?? []) topicName.set(t.id, t.titleRu);
  const ops: BatchOp[] = [];
  for (const r of a.review) {
    ops.push({
      entity: "errorJournal",
      id: errId(deviceId, r.q),
      build: (raw) => {
        const prev = raw as unknown as ErrorEntry | undefined;
        if (r.ok) {
          // Верный ответ при повторной встрече — шаг к исправлению.
          if (!prev || prev.status === "fixed") return null;
          const stage = prev.stage + 1;
          return { ...prev, stage, status: stage >= 3 ? "fixed" : prev.status, fixedAt: stage >= 3 ? now : null, nextReviewAt: stage >= 3 ? null : now + [1, 3, 7][Math.min(stage, 2)] * 86_400_000, reviewed: true };
        }
        const base = {
          date: dateKey(now), subject: "ort", section: null, topicId: null, topicName: topicName.get(r.topicId) ?? r.topicId,
          lessonId: null, exerciseId: `ort:${r.q}`, question: r.stem.slice(0, 4000),
          myAnswer: r.chosen === null ? "без ответа" : r.options[r.chosen]?.slice(0, 1000) ?? null,
          correctAnswer: r.options[r.correct]?.slice(0, 1000) ?? null, explanation: r.explanation.slice(0, 4000), difficulty: String(r.difficulty),
        };
        if (prev) return { ...prev, ...base, status: "open", stage: 0, nextReviewAt: now + 86_400_000, occurrences: prev.occurrences + 1, fixedAt: null, reviewed: false };
        return { ...base, reason: "unknown", status: "open", stage: 0, nextReviewAt: now + 86_400_000, occurrences: 1, fixedAt: null, reviewed: false };
      },
    });
  }
  await writeBatch(ops);
}

export function cachedCatalog(): OrtCatalog | null {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    return raw ? (JSON.parse(raw) as OrtCatalog) : null;
  } catch {
    return null;
  }
}

/* ---------- Упражнения урока и освоение тем ---------- */

export async function logLessonPractice(o: { topicId: string; lessonId: string; itemId: string; correct: boolean; difficulty: number; hintUsed: boolean; attempt: number }) {
  const now = Date.now();
  await put("ortPractice", { ...o, at: now, date: dateKey(now) } as Omit<OrtPracticeRecord, "id" | "updatedAt" | "deletedAt">);
  await recomputeMastery();
}

/** Все свидетельства освоения: задания завершённых тестов + упражнения уроков. */
export async function collectEvidence(): Promise<Evidence[]> {
  const [attempts, practice] = await Promise.all([db().ortAttempt.toArray(), db().ortPractice.toArray()]);
  const ev: Evidence[] = [];
  for (const a of live(attempts)) {
    if (a.status !== "finished" || !a.review) continue;
    const at = a.finishedAt ?? a.startedAt;
    for (const r of a.review) ev.push({ topicId: r.topicId, correct: r.ok, difficulty: r.difficulty, hint: false, at, source: "test" });
  }
  for (const p of live(practice)) ev.push({ topicId: p.topicId, correct: p.correct, difficulty: p.difficulty, hint: p.hintUsed, at: p.at, source: "practice", attempt: p.attempt });
  return ev;
}

/** Пересчёт освоения всех тем по фактическим ответам и запись изменившихся значений. */
export async function recomputeMastery(): Promise<void> {
  const { deviceId } = await getCreds();
  const now = Date.now();
  const results = computeAllMastery(await collectEvidence(), now);
  const subjectOf = new Map((cachedCatalog()?.topics ?? []).map((t) => [t.id, t.subjectId]));
  const existing = new Map(live(await db().topicMastery.toArray()).map((m) => [m.topicId, m]));
  const ops: BatchOp[] = [];
  for (const r of results.values()) {
    const prev = existing.get(r.topicId);
    const rec = {
      topicId: r.topicId, subjectId: subjectOf.get(r.topicId) ?? prev?.subjectId ?? "", mastery: r.mastery, evidence: r.evidence, status: r.status,
      lastSuccessAt: r.lastSuccessAt, lastActivityAt: r.lastActivityAt, reviewStage: r.reviewStage, nextReviewAt: r.nextReviewAt,
    };
    if (prev && (Object.keys(rec) as (keyof typeof rec)[]).every((k) => prev[k as keyof TopicMasteryRecord] === rec[k])) continue;
    ops.push({ entity: "topicMastery", id: prev?.id ?? `${deviceId}:tm:${r.topicId}`, build: () => rec });
  }
  if (ops.length) await writeBatch(ops);
}

/* ---------- Подписи ---------- */

export const tr = (lang: UiLang, o: { titleRu: string; titleKy: string }) => (lang === "ky" ? o.titleKy || o.titleRu : o.titleRu || o.titleKy);
