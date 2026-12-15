"use client";
import Dexie, { type Table } from "dexie";
import type { EntityName, SyncOp } from "../entities";
import type { EntityTypes } from "../types";

export interface OutboxEntry {
  key: string; // `${entity}:${id}` — повторные изменения одной записи схлопываются
  entity: EntityName;
  id: string;
  updatedAt: number;
  deleted: boolean;
  data: Record<string, unknown>;
  attempts: number;
}

export interface MetaEntry {
  key: string;
  value: unknown;
}

export class FocusDB extends Dexie {
  scheduleTemplate!: Table<EntityTypes["scheduleTemplate"], string>;
  scheduleItem!: Table<EntityTypes["scheduleItem"], string>;
  dailyPlan!: Table<EntityTypes["dailyPlan"], string>;
  dailyTask!: Table<EntityTypes["dailyTask"], string>;
  taskCompletion!: Table<EntityTypes["taskCompletion"], string>;
  studySession!: Table<EntityTypes["studySession"], string>;
  satResult!: Table<EntityTypes["satResult"], string>;
  satTopic!: Table<EntityTypes["satTopic"], string>;
  errorJournal!: Table<EntityTypes["errorJournal"], string>;
  lessonProgress!: Table<EntityTypes["lessonProgress"], string>;
  assessmentAttempt!: Table<EntityTypes["assessmentAttempt"], string>;
  exerciseAttempt!: Table<EntityTypes["exerciseAttempt"], string>;
  skillProgress!: Table<EntityTypes["skillProgress"], string>;
  weeklyReport!: Table<EntityTypes["weeklyReport"], string>;
  learningSettings!: Table<EntityTypes["learningSettings"], string>;
  vocabularyWord!: Table<EntityTypes["vocabularyWord"], string>;
  vocabularyReview!: Table<EntityTypes["vocabularyReview"], string>;
  cppTopic!: Table<EntityTypes["cppTopic"], string>;
  cppProgress!: Table<EntityTypes["cppProgress"], string>;
  habit!: Table<EntityTypes["habit"], string>;
  habitLog!: Table<EntityTypes["habitLog"], string>;
  settings!: Table<EntityTypes["settings"], string>;
  studentProfile!: Table<EntityTypes["studentProfile"], string>;
  ortAttempt!: Table<EntityTypes["ortAttempt"], string>;
  ortPractice!: Table<EntityTypes["ortPractice"], string>;
  topicMastery!: Table<EntityTypes["topicMastery"], string>;
  outbox!: Table<OutboxEntry, string>;
  meta!: Table<MetaEntry, string>;

  constructor() {
    super("focus1600");
    this.version(1).stores({
      scheduleTemplate: "id, code, sortOrder",
      scheduleItem: "id, templateId",
      dailyPlan: "id, date",
      dailyTask: "id, date, planId",
      taskCompletion: "id, taskId, date",
      studySession: "id, date, status, subject",
      satResult: "id, date",
      satTopic: "id, section",
      satError: "id, date, topicId",
      vocabularyWord: "id, dueAt, word",
      vocabularyReview: "id, date, wordId",
      cppTopic: "id, slug, sortOrder",
      cppProgress: "id, topicId",
      habit: "id, sortOrder",
      habitLog: "id, date, habitId",
      settings: "id",
      outbox: "key, entity",
      meta: "key",
    });
    // v2 — образовательная платформа. satError → errorJournal (единый журнал ошибок), новые поля словаря.
    this.version(2)
      .stores({
        satError: null,
        errorJournal: "id, date, subject, status, nextReviewAt, exerciseId",
        vocabularyWord: "id, dueAt, word, language",
        lessonProgress: "id, lessonId, subject",
        assessmentAttempt: "id, assessmentId, subject, date",
        exerciseAttempt: "id, attemptId, subject, date, exerciseId",
        skillProgress: "id, subject",
        weeklyReport: "id, weekStart",
        learningSettings: "id",
      })
      .upgrade(async (tx) => {
        const old = (await tx.table("satError").toArray()) as Record<string, unknown>[];
        const mapped = old.map((e) => upgradeSatError(e));
        if (mapped.length) await tx.table("errorJournal").bulkPut(mapped);
        await tx.table("vocabularyWord").toCollection().modify((w: Record<string, unknown>) => {
          w.language ??= "en";
          w.category ??= "sat";
          w.translationKy ??= null;
          w.pinyin ??= null;
          w.exampleTranslation ??= null;
          w.favorite ??= false;
          w.source ??= "starter";
          w.lessonId ??= null;
          w.lastReviewedAt ??= null;
        });
        // Очередь синхронизации: несохранённые на сервере правки satError переводим в новый формат.
        const outbox = tx.table("outbox");
        const pending = (await outbox.where("entity").equals("satError").toArray()) as OutboxEntry[];
        for (const p of pending) {
          await outbox.delete(p.key);
          const data = upgradeSatError({ ...p.data, id: p.id });
          delete data.id;
          await outbox.put({ ...p, key: `errorJournal:${p.id}`, entity: "errorJournal", data });
        }
      });
    // v3 — подготовка к ОРТ: профиль ученика, попытки (пишет сервер), упражнения, освоение тем.
    this.version(3).stores({
      studentProfile: "id",
      ortAttempt: "id, testId, kind, subjectId, status, startedAt",
      ortPractice: "id, topicId, date",
      topicMastery: "id, topicId, subjectId",
    });
  }
}

function upgradeSatError(e: Record<string, unknown>): Record<string, unknown> {
  const section = e.section === "rw" ? "rw" : "math";
  return {
    ...e,
    section,
    subject: section === "rw" ? "english" : "math",
    topicName: null,
    lessonId: null,
    exerciseId: null,
    difficulty: null,
    status: e.reviewed ? "fixed" : "open",
    stage: 0,
    nextReviewAt: e.reviewed ? null : Date.now(),
    occurrences: 1,
    fixedAt: e.reviewed ? Date.now() : null,
  };
}

let _db: FocusDB | null = null;

export function db(): FocusDB {
  if (!_db) _db = new FocusDB();
  return _db;
}

export function table<E extends EntityName>(entity: E): Table<EntityTypes[E], string> {
  return db()[entity] as unknown as Table<EntityTypes[E], string>;
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const m = await db().meta.get(key);
  return m?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown) {
  await db().meta.put({ key, value });
}

export function outboxToOp(e: OutboxEntry): SyncOp {
  return { opId: `${e.key}@${e.updatedAt}`, entity: e.entity, id: e.id, updatedAt: e.updatedAt, deleted: e.deleted, data: e.data };
}
