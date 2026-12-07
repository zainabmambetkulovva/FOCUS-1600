"use client";
/**
 * Запись данных: сначала IndexedDB + офлайн-очередь (outbox) в одной транзакции,
 * затем фоновая синхронизация с PostgreSQL. Интерфейс работает мгновенно и без интернета.
 */
import type { Table } from "dexie";
import { db, table, type OutboxEntry } from "./db";
import { ENTITY_SPECS, type EntityName } from "../entities";
import type { EntityTypes } from "../types";
import { uuid } from "./device";

type Rec<E extends EntityName> = EntityTypes[E];
type Input<E extends EntityName> = Omit<Rec<E>, "updatedAt" | "deletedAt" | "id"> & { id?: string };

let notify: (() => void) | null = null;
export function onLocalChange(fn: () => void) {
  notify = fn;
}

let lastTs = 0;
function stamp(prev?: number): number {
  let t = Date.now();
  if (t <= lastTs) t = lastTs + 1;
  if (prev && t <= prev) t = prev + 1;
  lastTs = t;
  return t;
}

function dataOf(entity: EntityName, rec: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(ENTITY_SPECS[entity].fields)) out[k] = rec[k] ?? null;
  return out;
}

function tablesFor(entities: EntityName[]) {
  const d = db();
  return [...[...new Set(entities)].map((e) => d[e] as unknown as Table<unknown, string>), d.outbox as unknown as Table<unknown, string>];
}

/** Создать или полностью заменить запись. */
export async function put<E extends EntityName>(entity: E, input: Input<E>): Promise<Rec<E>> {
  const [r] = await putMany(entity, [input]);
  return r;
}

export async function putMany<E extends EntityName>(entity: E, inputs: Input<E>[]): Promise<Rec<E>[]> {
  const t = table(entity);
  const out: Rec<E>[] = [];
  await db().transaction("rw", tablesFor([entity]), async () => {
    for (const input of inputs) {
      const id = input.id ?? uuid();
      const prev = await t.get(id);
      const rec = { ...input, id, updatedAt: stamp(prev?.updatedAt), deletedAt: null } as unknown as Rec<E>;
      await t.put(rec);
      await enqueue(entity, rec as unknown as Record<string, unknown>, false);
      out.push(rec);
    }
  });
  notify?.();
  return out;
}

/** Частичное обновление существующей записи. */
export async function patch<E extends EntityName>(entity: E, id: string, changes: Partial<Rec<E>>): Promise<Rec<E> | undefined> {
  const t = table(entity);
  let result: Rec<E> | undefined;
  await db().transaction("rw", tablesFor([entity]), async () => {
    const prev = await t.get(id);
    if (!prev) return;
    const rec = { ...prev, ...changes, id, updatedAt: stamp(prev.updatedAt) } as Rec<E>;
    await t.put(rec);
    await enqueue(entity, rec as unknown as Record<string, unknown>, !!rec.deletedAt);
    result = rec;
  });
  notify?.();
  return result;
}

/** Мягкое удаление (tombstone синхронизируется на сервер). */
export async function remove<E extends EntityName>(entity: E, ids: string[]) {
  const t = table(entity);
  await db().transaction("rw", tablesFor([entity]), async () => {
    for (const id of ids) {
      const prev = await t.get(id);
      if (!prev || prev.deletedAt) continue;
      const ts = stamp(prev.updatedAt);
      const rec = { ...prev, updatedAt: ts, deletedAt: ts } as Rec<E>;
      await t.put(rec);
      await enqueue(entity, rec as unknown as Record<string, unknown>, true);
    }
  });
  notify?.();
}

/** Операция пакетной записи: build получает текущую (не удалённую) запись и возвращает новую или null (пропустить). */
export interface BatchOp {
  entity: EntityName;
  id: string;
  build: (prev: Record<string, unknown> | undefined) => Record<string, unknown> | null;
}

/**
 * Несколько записей в одной транзакции. Внутри транзакции ожидаются только промисы Dexie
 * (без вложенных async-обёрток), поэтому IndexedDB не фиксирует транзакцию раньше времени.
 */
export async function writeBatch(ops: BatchOp[]) {
  const d = db();
  await d.transaction("rw", tablesFor(ops.map((o) => o.entity)), async () => {
    for (const op of ops) {
      const t = table(op.entity) as unknown as Table<Record<string, unknown>, string>;
      const raw = await t.get(op.id);
      const prev = raw && !raw.deletedAt ? raw : undefined;
      const data = op.build(prev);
      if (!data) continue;
      const rec = { ...data, id: op.id, updatedAt: stamp(raw?.updatedAt as number | undefined), deletedAt: null };
      await t.put(rec);
      await d.outbox.put(outboxEntry(op.entity, rec, false));
    }
  });
  notify?.();
}

function outboxEntry(entity: EntityName, rec: Record<string, unknown>, deleted: boolean): OutboxEntry {
  return {
    key: `${entity}:${rec.id as string}`,
    entity,
    id: rec.id as string,
    updatedAt: rec.updatedAt as number,
    deleted,
    data: dataOf(entity, rec),
    attempts: 0,
  };
}

async function enqueue(entity: EntityName, rec: Record<string, unknown>, deleted: boolean) {
  const entry: OutboxEntry = {
    key: `${entity}:${rec.id as string}`,
    entity,
    id: rec.id as string,
    updatedAt: rec.updatedAt as number,
    deleted,
    data: dataOf(entity, rec),
    attempts: 0,
  };
  await db().outbox.put(entry);
}

/** Выполнить несколько операций атомарно в одной транзакции IndexedDB. */
export async function atomically(entities: EntityName[], fn: () => Promise<void>) {
  await db().transaction("rw", tablesFor(entities), fn);
  notify?.();
}

export const live = <T extends { deletedAt?: number | null }>(rows: T[]) => rows.filter((r) => !r.deletedAt);
