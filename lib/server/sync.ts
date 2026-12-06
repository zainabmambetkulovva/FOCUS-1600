import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import {
  ENTITY_ORDER,
  ENTITY_SPECS,
  MAX_OPS_PER_PUSH,
  isEntityName,
  type EntityName,
  type FieldSpec,
  type SyncOp,
  type SyncOpResult,
} from "../entities";
import { HttpError } from "./auth";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Delegate = {
  findUnique: (args: any) => Promise<any>;
  findMany: (args: any) => Promise<any[]>;
  create: (args: any) => Promise<any>;
  updateMany: (args: any) => Promise<{ count: number }>;
  deleteMany: (args: any) => Promise<{ count: number }>;
};

export function delegateFor(entity: EntityName): Delegate {
  return (prisma as any)[ENTITY_SPECS[entity].model] as Delegate;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const ID_RE = /^[A-Za-z0-9:_-]{1,200}$/;

function coerceField(name: string, spec: FieldSpec, value: unknown): unknown {
  if (value === null || value === undefined) {
    if (spec.nullable) return null;
    throw new Error(`Поле ${name} обязательно`);
  }
  switch (spec.type) {
    case "string": {
      if (typeof value !== "string") throw new Error(`Поле ${name} должно быть строкой`);
      if (spec.max && value.length > spec.max) throw new Error(`Поле ${name} слишком длинное`);
      return value;
    }
    case "int": {
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Поле ${name} должно быть числом`);
      const v = Math.round(value);
      if (Math.abs(v) > 2_147_483_647) throw new Error(`Поле ${name} вне диапазона`);
      return v;
    }
    case "float": {
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Поле ${name} должно быть числом`);
      return value;
    }
    case "bool": {
      if (typeof value !== "boolean") throw new Error(`Поле ${name} должно быть boolean`);
      return value;
    }
    case "date": {
      const ms = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
      if (!Number.isFinite(ms)) throw new Error(`Поле ${name} должно быть датой`);
      return new Date(ms);
    }
    case "json": {
      const str = JSON.stringify(value);
      if (str.length > 20_000) throw new Error(`Поле ${name} слишком большое`);
      return value as Prisma.InputJsonValue;
    }
  }
}

export function validateOpData(entity: EntityName, data: Record<string, unknown>, partial: boolean) {
  const spec = ENTITY_SPECS[entity].fields as Record<string, FieldSpec>;
  const out: Record<string, unknown> = {};
  for (const [name, fs] of Object.entries(spec)) {
    if (!(name in data)) {
      if (partial) continue;
      if (fs.nullable) {
        out[name] = null;
        continue;
      }
      throw new Error(`Поле ${name} отсутствует`);
    }
    out[name] = coerceField(name, fs, data[name]);
  }
  return out;
}

/** Ссылки на родительские записи должны принадлежать тому же устройству. */
const PARENT_REFS: Partial<Record<EntityName, { field: string; entity: EntityName; allowPreset?: boolean }[]>> = {
  scheduleItem: [{ field: "templateId", entity: "scheduleTemplate" }],
  dailyPlan: [{ field: "templateId", entity: "scheduleTemplate" }],
  dailyTask: [{ field: "planId", entity: "dailyPlan" }],
  taskCompletion: [{ field: "taskId", entity: "dailyTask" }],
  satError: [{ field: "topicId", entity: "satTopic" }],
  vocabularyReview: [{ field: "wordId", entity: "vocabularyWord" }],
  cppProgress: [{ field: "topicId", entity: "cppTopic" }],
  habitLog: [{ field: "habitId", entity: "habit" }],
};

async function checkParents(deviceId: string, entity: EntityName, data: Record<string, unknown>) {
  for (const ref of PARENT_REFS[entity] ?? []) {
    const parentId = data[ref.field];
    if (parentId === null || parentId === undefined) continue;
    const parent = await delegateFor(ref.entity).findUnique({ where: { id: parentId }, select: { deviceId: true } });
    if (!parent) throw new Error(`Родительская запись ${ref.entity} не найдена`);
    if (parent.deviceId !== deviceId) throw new Error("Чужая родительская запись");
  }
}

export async function applyOp(deviceId: string, op: SyncOp): Promise<SyncOpResult> {
  const entity = op.entity;
  const delegate = delegateFor(entity);
  const clientUpdatedAt = new Date(op.updatedAt);
  const existing = await delegate.findUnique({ where: { id: op.id }, select: { deviceId: true, clientUpdatedAt: true } });
  if (existing && existing.deviceId !== deviceId) {
    return { opId: op.opId, status: "rejected", error: "Запись принадлежит другому устройству" };
  }

  if (op.deleted) {
    if (!existing) return { opId: op.opId, status: "applied" };
    if (existing.clientUpdatedAt > clientUpdatedAt) return { opId: op.opId, status: "stale" };
    await delegate.updateMany({
      where: { id: op.id, deviceId },
      data: { deletedAt: clientUpdatedAt, clientUpdatedAt },
    });
    return { opId: op.opId, status: "applied" };
  }

  const data = validateOpData(entity, op.data, !!existing);
  await checkParents(deviceId, entity, data);

  if (existing) {
    if (existing.clientUpdatedAt > clientUpdatedAt) return { opId: op.opId, status: "stale" };
    await delegate.updateMany({
      where: { id: op.id, deviceId },
      data: { ...data, clientUpdatedAt, deletedAt: null },
    });
    return { opId: op.opId, status: "applied" };
  }

  try {
    await delegate.create({ data: { ...data, id: op.id, deviceId, clientUpdatedAt } });
    return { opId: op.opId, status: "applied" };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      // Гонка: запись с этим id уже создана параллельным запросом, либо нарушена уникальность (deviceId+date).
      const again = await delegate.findUnique({ where: { id: op.id }, select: { deviceId: true } });
      if (again && again.deviceId === deviceId) {
        await delegate.updateMany({ where: { id: op.id, deviceId }, data: { ...data, clientUpdatedAt } });
        return { opId: op.opId, status: "applied" };
      }
      return { opId: op.opId, status: "rejected", error: "Нарушено ограничение уникальности" };
    }
    throw e;
  }
}

export function parseOps(body: unknown): SyncOp[] {
  if (!body || typeof body !== "object" || !Array.isArray((body as { ops?: unknown }).ops)) {
    throw new HttpError(400, "Ожидается { ops: [...] }");
  }
  const raw = (body as { ops: unknown[] }).ops;
  if (raw.length > MAX_OPS_PER_PUSH) throw new HttpError(413, `Не больше ${MAX_OPS_PER_PUSH} операций за запрос`);
  return raw.map((o) => {
    const op = o as Partial<SyncOp>;
    if (!op || typeof op !== "object") throw new HttpError(400, "Неверная операция");
    if (!isEntityName(op.entity)) throw new HttpError(400, "Неизвестная сущность");
    if (typeof op.id !== "string" || !ID_RE.test(op.id)) throw new HttpError(400, "Неверный id");
    if (typeof op.opId !== "string" || op.opId.length > 400) throw new HttpError(400, "Неверный opId");
    if (typeof op.updatedAt !== "number" || !Number.isFinite(op.updatedAt)) throw new HttpError(400, "Неверный updatedAt");
    return {
      opId: op.opId,
      entity: op.entity,
      id: op.id,
      updatedAt: Math.min(op.updatedAt, Date.now() + 5 * 60_000),
      deleted: !!op.deleted,
      data: op.data && typeof op.data === "object" ? (op.data as Record<string, unknown>) : {},
    };
  });
}

export async function applyOps(deviceId: string, ops: SyncOp[]): Promise<SyncOpResult[]> {
  const order = new Map(ENTITY_ORDER.map((e, i) => [e, i]));
  const sorted = [...ops].sort((a, b) => order.get(a.entity)! - order.get(b.entity)!);
  const results: SyncOpResult[] = [];
  for (const op of sorted) {
    try {
      results.push(await applyOp(deviceId, op));
    } catch (e) {
      results.push({ opId: op.opId, status: "rejected", error: e instanceof Error ? e.message : "Ошибка" });
    }
  }
  return results;
}

/** Сериализация записи БД в клиентский формат (даты → ms). */
export function serializeRecord(entity: EntityName, row: Record<string, unknown>) {
  const spec = ENTITY_SPECS[entity].fields as Record<string, FieldSpec>;
  const out: Record<string, unknown> = { id: row.id };
  for (const [name, fs] of Object.entries(spec)) {
    const v = row[name];
    out[name] = fs.type === "date" ? (v instanceof Date ? v.getTime() : null) : v ?? (fs.nullable ? null : v);
  }
  out.updatedAt = (row.clientUpdatedAt as Date).getTime();
  out.deletedAt = row.deletedAt instanceof Date ? row.deletedAt.getTime() : null;
  return out;
}

const PULL_LIMIT = 2000;

export async function pullChanges(deviceId: string, since: Date | null) {
  const startedAt = Date.now();
  const changes: Partial<Record<EntityName, unknown[]>> = {};
  let hasMore = false;
  let cursor = startedAt - 5_000; // перекрытие: повторная запись безопасна (идемпотентно)
  for (const entity of ENTITY_ORDER) {
    const where: Record<string, unknown> = { deviceId };
    if (since) where.serverUpdatedAt = { gt: since };
    const rows = await delegateFor(entity).findMany({ where, orderBy: { serverUpdatedAt: "asc" }, take: PULL_LIMIT });
    if (rows.length === PULL_LIMIT) {
      hasMore = true;
      const last = (rows[rows.length - 1].serverUpdatedAt as Date).getTime() - 1;
      cursor = Math.min(cursor, last);
    }
    if (rows.length) changes[entity] = rows.map((r) => serializeRecord(entity, r));
  }
  return { changes, cursor: new Date(cursor).toISOString(), hasMore };
}

/** Полный экспорт данных устройства (включая удалённые записи — нет, только живые). */
export async function exportDevice(deviceId: string) {
  const data: Partial<Record<EntityName, unknown[]>> = {};
  for (const entity of ENTITY_ORDER) {
    const rows = await delegateFor(entity).findMany({ where: { deviceId, deletedAt: null } });
    data[entity] = rows.map((r) => serializeRecord(entity, r));
  }
  return data;
}

/** Удаление прогресса (кроме шаблонов, привычек и настроек) — используется «Сбросом прогресса». */
export async function resetProgress(deviceId: string) {
  await prisma.$transaction([
    prisma.vocabularyReview.deleteMany({ where: { deviceId } }),
    prisma.vocabularyWord.deleteMany({ where: { deviceId } }),
    prisma.taskCompletion.deleteMany({ where: { deviceId } }),
    prisma.dailyTask.deleteMany({ where: { deviceId } }),
    prisma.dailyPlan.deleteMany({ where: { deviceId } }),
    prisma.studySession.deleteMany({ where: { deviceId } }),
    prisma.sATError.deleteMany({ where: { deviceId } }),
    prisma.sATResult.deleteMany({ where: { deviceId } }),
    prisma.sATTopic.deleteMany({ where: { deviceId } }),
    prisma.cppProgress.deleteMany({ where: { deviceId } }),
    prisma.cppTopic.deleteMany({ where: { deviceId } }),
    prisma.habitLog.deleteMany({ where: { deviceId } }),
    prisma.notificationLog.deleteMany({ where: { deviceId } }),
  ]);
}
