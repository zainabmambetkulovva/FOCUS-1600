import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import {
  ENTITY_ORDER,
  ENTITY_SPECS,
  LARGE_JSON_FIELDS,
  LEGACY_ENTITY,
  MAX_OPS_PER_PUSH,
  isEntityName,
  isServerOnly,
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
  createMany: (args: any) => Promise<{ count: number }>;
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
      if (str.length > (LARGE_JSON_FIELDS.has(name) ? 200_000 : 20_000)) throw new Error(`Поле ${name} слишком большое`);
      return value as Prisma.InputJsonValue;
    }
  }
}

export function validateOpData(entity: EntityName, data: Record<string, unknown>, partial: boolean) {
  const spec = ENTITY_SPECS[entity].fields as Record<string, FieldSpec>;
  const out: Record<string, unknown> = {};
  for (const [name, fs] of Object.entries(spec)) {
    if (!(name in data) || (data[name] === null && !fs.nullable && fs.def !== undefined)) {
      if (partial && !(name in data)) continue;
      if (fs.def !== undefined) {
        if (!partial) out[name] = fs.def;
        continue;
      }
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
  errorJournal: [{ field: "topicId", entity: "satTopic" }],
  exerciseAttempt: [{ field: "attemptId", entity: "assessmentAttempt" }],
  vocabularyReview: [{ field: "wordId", entity: "vocabularyWord" }],
  cppProgress: [{ field: "topicId", entity: "cppTopic" }],
  habitLog: [{ field: "habitId", entity: "habit" }],
};

/** Ссылки на общий каталог учебной программы (без deviceId): запись каталога должна существовать. */
const CATALOG_REFS: Partial<Record<EntityName, { field: string; model: string }[]>> = {
  lessonProgress: [{ field: "lessonId", model: "lesson" }],
  assessmentAttempt: [{ field: "assessmentId", model: "assessment" }],
};

/* eslint-disable @typescript-eslint/no-explicit-any */
async function existingCatalogIds(model: string, ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows: { id: string }[] = await (prisma as any)[model].findMany({ where: { id: { in: ids } }, select: { id: true } });
  return new Set(rows.map((r) => r.id));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function checkCatalog(entity: EntityName, data: Record<string, unknown>) {
  for (const ref of CATALOG_REFS[entity] ?? []) {
    const v = data[ref.field];
    if (typeof v !== "string") continue;
    if (!(await existingCatalogIds(ref.model, [v])).has(v)) throw new Error(`Нет записи каталога ${ref.model}: ${v}`);
  }
}

/** Старый клиент (кеш PWA) прислал satError — переводим в формат единого журнала ошибок. */
function upgradeLegacyData(legacy: string, data: Record<string, unknown>): Record<string, unknown> {
  if (legacy !== "satError") return data;
  const section = data.section === "rw" ? "rw" : "math";
  return {
    subject: section === "rw" ? "english" : "math",
    topicName: null,
    lessonId: null,
    exerciseId: null,
    difficulty: null,
    status: data.reviewed ? "fixed" : "open",
    stage: 0,
    nextReviewAt: data.reviewed ? null : Date.now(),
    occurrences: 1,
    fixedAt: data.reviewed ? Date.now() : null,
    ...data,
    section,
  };
}

async function checkParents(deviceId: string, entity: EntityName, data: Record<string, unknown>) {
  await checkCatalog(entity, data);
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
  if (isServerOnly(entity)) return { opId: op.opId, status: "rejected", error: "Эти данные записывает только сервер" };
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
    const rawEntity = op.entity as string | undefined;
    const legacy = typeof rawEntity === "string" && rawEntity in LEGACY_ENTITY ? rawEntity : null;
    const entity = legacy ? LEGACY_ENTITY[legacy] : rawEntity;
    if (!isEntityName(entity)) throw new HttpError(400, "Неизвестная сущность");
    if (typeof op.id !== "string" || !ID_RE.test(op.id)) throw new HttpError(400, "Неверный id");
    if (typeof op.opId !== "string" || op.opId.length > 400) throw new HttpError(400, "Неверный opId");
    if (typeof op.updatedAt !== "number" || !Number.isFinite(op.updatedAt)) throw new HttpError(400, "Неверный updatedAt");
    const data = op.data && typeof op.data === "object" ? (op.data as Record<string, unknown>) : {};
    return {
      opId: op.opId,
      entity,
      id: op.id,
      updatedAt: Math.min(op.updatedAt, Date.now() + 5 * 60_000),
      deleted: !!op.deleted,
      data: legacy ? upgradeLegacyData(legacy, data) : data,
    };
  });
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Ошибка");

/**
 * Пакетное применение: на каждую сущность — один запрос существующих записей,
 * один запрос родителей и один createMany для новых записей. Обновления и удаления
 * выполняются по одному (их обычно мало). При сбое пакетной вставки — откат к applyOp.
 */
export async function applyOps(deviceId: string, ops: SyncOp[]): Promise<SyncOpResult[]> {
  const results: SyncOpResult[] = [];
  for (const op of ops) {
    if (isServerOnly(op.entity)) results.push({ opId: op.opId, status: "rejected", error: "Эти данные записывает только сервер" });
  }
  for (const entity of ENTITY_ORDER) {
    if (isServerOnly(entity)) continue;
    // Последняя операция по id побеждает внутри пакета.
    const byId = new Map<string, SyncOp>();
    for (const op of ops) {
      if (op.entity !== entity) continue;
      const prev = byId.get(op.id);
      if (!prev || op.updatedAt >= prev.updatedAt) {
        if (prev) results.push({ opId: prev.opId, status: "stale" });
        byId.set(op.id, op);
      } else {
        results.push({ opId: op.opId, status: "stale" });
      }
    }
    if (!byId.size) continue;
    const group = [...byId.values()];
    const delegate = delegateFor(entity);
    const existingRows = await delegate.findMany({
      where: { id: { in: group.map((o) => o.id) } },
      select: { id: true, deviceId: true, clientUpdatedAt: true },
    });
    const existing = new Map(existingRows.map((r) => [r.id as string, r as { deviceId: string; clientUpdatedAt: Date }]));

    // Валидация и проверка родителей одним запросом на ссылку.
    const prepared: { op: SyncOp; data: Record<string, unknown> }[] = [];
    const deletes: SyncOp[] = [];
    for (const op of group) {
      const ex = existing.get(op.id);
      if (ex && ex.deviceId !== deviceId) {
        results.push({ opId: op.opId, status: "rejected", error: "Запись принадлежит другому устройству" });
        continue;
      }
      if (ex && ex.clientUpdatedAt.getTime() > op.updatedAt) {
        results.push({ opId: op.opId, status: "stale" });
        continue;
      }
      if (op.deleted) {
        if (!ex) results.push({ opId: op.opId, status: "applied" });
        else deletes.push(op);
        continue;
      }
      try {
        prepared.push({ op, data: validateOpData(entity, op.data, !!ex) });
      } catch (e) {
        results.push({ opId: op.opId, status: "rejected", error: errMsg(e) });
      }
    }
    let valid = prepared;
    for (const ref of CATALOG_REFS[entity] ?? []) {
      const ids = [...new Set(valid.map((p) => p.data[ref.field]).filter((v): v is string => typeof v === "string"))];
      const found = await existingCatalogIds(ref.model, ids);
      valid = valid.filter((p) => {
        const v = p.data[ref.field];
        if (typeof v !== "string" || found.has(v)) return true;
        results.push({ opId: p.op.opId, status: "rejected", error: `Нет записи каталога ${ref.model}: ${v}` });
        return false;
      });
    }
    for (const ref of PARENT_REFS[entity] ?? []) {
      const ids = [...new Set(valid.map((p) => p.data[ref.field]).filter((v): v is string => typeof v === "string"))];
      if (!ids.length) continue;
      const parents = await delegateFor(ref.entity).findMany({ where: { id: { in: ids } }, select: { id: true, deviceId: true } });
      const owner = new Map(parents.map((p) => [p.id as string, p.deviceId as string]));
      valid = valid.filter((p) => {
        const pid = p.data[ref.field];
        if (pid === null || pid === undefined) return true;
        const o = owner.get(pid as string);
        if (o === deviceId) return true;
        results.push({ opId: p.op.opId, status: "rejected", error: o ? "Чужая родительская запись" : `Родительская запись ${ref.entity} не найдена` });
        return false;
      });
    }

    for (const op of deletes) {
      try {
        const at = new Date(op.updatedAt);
        await delegate.updateMany({ where: { id: op.id, deviceId }, data: { deletedAt: at, clientUpdatedAt: at } });
        results.push({ opId: op.opId, status: "applied" });
      } catch (e) {
        results.push({ opId: op.opId, status: "rejected", error: errMsg(e) });
      }
    }

    const creates = valid.filter((p) => !existing.has(p.op.id));
    const updates = valid.filter((p) => existing.has(p.op.id));
    for (const { op, data } of updates) {
      try {
        const at = new Date(op.updatedAt);
        await delegate.updateMany({ where: { id: op.id, deviceId }, data: { ...data, clientUpdatedAt: at, deletedAt: null } });
        results.push({ opId: op.opId, status: "applied" });
      } catch (e) {
        results.push({ opId: op.opId, status: "rejected", error: errMsg(e) });
      }
    }
    if (creates.length) {
      try {
        await delegate.createMany({
          data: creates.map(({ op, data }) => ({ ...data, id: op.id, deviceId, clientUpdatedAt: new Date(op.updatedAt) })),
        });
        for (const { op } of creates) results.push({ opId: op.opId, status: "applied" });
      } catch {
        // Гонка или нарушение уникальности — применяем по одной, чтобы точно определить результат.
        for (const { op } of creates) {
          try {
            results.push(await applyOp(deviceId, op));
          } catch (e) {
            results.push({ opId: op.opId, status: "rejected", error: errMsg(e) });
          }
        }
      }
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
    prisma.exerciseAttempt.deleteMany({ where: { deviceId } }),
    prisma.assessmentAttempt.deleteMany({ where: { deviceId } }),
    prisma.lessonProgress.deleteMany({ where: { deviceId } }),
    prisma.skillProgress.deleteMany({ where: { deviceId } }),
    prisma.weeklyReport.deleteMany({ where: { deviceId } }),
    prisma.errorJournal.deleteMany({ where: { deviceId } }),
    prisma.sATResult.deleteMany({ where: { deviceId } }),
    prisma.sATTopic.deleteMany({ where: { deviceId } }),
    prisma.cppProgress.deleteMany({ where: { deviceId } }),
    prisma.cppTopic.deleteMany({ where: { deviceId } }),
    prisma.habitLog.deleteMany({ where: { deviceId } }),
    prisma.notificationLog.deleteMany({ where: { deviceId } }),
    prisma.topicMastery.deleteMany({ where: { deviceId } }),
    prisma.ortPractice.deleteMany({ where: { deviceId } }),
    prisma.ortAttempt.deleteMany({ where: { deviceId } }),
  ]);
}
