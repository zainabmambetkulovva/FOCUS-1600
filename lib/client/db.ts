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
  satError!: Table<EntityTypes["satError"], string>;
  vocabularyWord!: Table<EntityTypes["vocabularyWord"], string>;
  vocabularyReview!: Table<EntityTypes["vocabularyReview"], string>;
  cppTopic!: Table<EntityTypes["cppTopic"], string>;
  cppProgress!: Table<EntityTypes["cppProgress"], string>;
  habit!: Table<EntityTypes["habit"], string>;
  habitLog!: Table<EntityTypes["habitLog"], string>;
  settings!: Table<EntityTypes["settings"], string>;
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
  }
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
