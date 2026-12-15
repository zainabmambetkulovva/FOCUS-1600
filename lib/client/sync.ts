"use client";
/**
 * Движок синхронизации IndexedDB ⇄ PostgreSQL.
 * push: отправляет outbox (идемпотентно, id задаёт клиент) → удаляет подтверждённые записи очереди.
 * pull: загружает изменения после курсора; локальные несинхронизированные правки не перезаписываются.
 */
import { db, getMeta, outboxToOp, setMeta, table } from "./db";
import { authHeader, getCreds, type DeviceCreds } from "./device";
import { ENTITY_ORDER, ENTITY_SPECS, MAX_OPS_PER_PUSH, isServerOnly, type EntityName, type SyncOpResult } from "../entities";
import { onLocalChange } from "./store";

export interface SyncState {
  online: boolean;
  syncing: boolean;
  pending: number;
  lastSyncAt: number | null;
  error: string | null;
  registered: boolean;
}

let state: SyncState = { online: true, syncing: false, pending: 0, lastSyncAt: null, error: null, registered: false };
const listeners = new Set<() => void>();

function setState(p: Partial<SyncState>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

export const syncStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => state,
  server: (): SyncState => ({ online: true, syncing: false, pending: 0, lastSyncAt: null, error: null, registered: false }),
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}, creds?: DeviceCreds): Promise<T> {
  const c = creds ?? (await getCreds());
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader(c),
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* не JSON */
  }
  if (!res.ok) {
    const msg = (json as { error?: string })?.error ?? `Ошибка ${res.status}`;
    throw new ApiError(res.status, msg);
  }
  return json as T;
}

export async function register(creds?: DeviceCreds): Promise<{ created: boolean }> {
  const c = creds ?? (await getCreds());
  const res = await fetch("/api/device/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deviceId: c.deviceId, secret: c.secret, label: navigator.userAgent.slice(0, 100) }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string; created?: boolean };
  if (!res.ok) throw new ApiError(res.status, json.error ?? `Ошибка ${res.status}`);
  await setMeta("registered", true);
  setState({ registered: true });
  return { created: !!json.created };
}

async function countPending() {
  const n = await db().outbox.count();
  setState({ pending: n });
  return n;
}

const PUSH_BATCH = 100;

async function push(): Promise<void> {
  const order = new Map(ENTITY_ORDER.map((e, i) => [e, i]));
  for (let round = 0; round < 50; round++) {
    await countPending();
    const all = await db().outbox.toArray();
    if (!all.length) return;
    all.sort((a, b) => order.get(a.entity)! - order.get(b.entity)! || a.updatedAt - b.updatedAt);
    const batch = all.slice(0, Math.min(PUSH_BATCH, MAX_OPS_PER_PUSH));
    const { results } = await api<{ results: SyncOpResult[] }>("/api/sync", {
      method: "POST",
      body: JSON.stringify({ ops: batch.map(outboxToOp) }),
    });
    const byOp = new Map(results.map((r) => [r.opId, r]));
    const rejected: { key: string; error?: string }[] = [];
    await db().transaction("rw", db().outbox, async () => {
      for (const e of batch) {
        const r = byOp.get(outboxToOp(e).opId);
        if (!r) continue;
        const current = await db().outbox.get(e.key);
        if (r.status === "rejected") {
          // Повторяем позже (например, родитель ещё не дошёл), после 5 попыток — снимаем.
          if (current && current.updatedAt === e.updatedAt) {
            if (current.attempts >= 4) {
              await db().outbox.delete(e.key);
              rejected.push({ key: e.key, error: r.error });
            } else {
              await db().outbox.put({ ...current, attempts: current.attempts + 1 });
            }
          }
          continue;
        }
        if (current && current.updatedAt === e.updatedAt) await db().outbox.delete(e.key);
      }
    });
    if (rejected.length) {
      const prev = (await getMeta<unknown[]>("syncRejected")) ?? [];
      await setMeta("syncRejected", [...prev, ...rejected.map((x) => ({ ...x, at: Date.now() }))].slice(-50));
    }
    const progressed = results.some((r) => r.status !== "rejected");
    if (!progressed) return;
  }
}

async function pull(): Promise<void> {
  for (let round = 0; round < 20; round++) {
    const since = await getMeta<string>("cursor");
    const q = since ? `?since=${encodeURIComponent(since)}` : "";
    const res = await api<{ changes: Partial<Record<EntityName, Record<string, unknown>[]>>; cursor: string; hasMore: boolean }>(
      `/api/sync${q}`,
    );
    await applyRemote(res.changes);
    await setMeta("cursor", res.cursor);
    if (!res.hasMore) return;
  }
}

export async function applyRemote(changes: Partial<Record<EntityName, Record<string, unknown>[]>>) {
  const entities = ENTITY_ORDER.filter((e) => changes[e]?.length);
  if (!entities.length) return;
  const d = db();
  await d.transaction("rw", [...entities.map((e) => d[e]), d.outbox], async () => {
    for (const entity of entities) {
      const t = table(entity);
      for (const remote of changes[entity]!) {
        const id = remote.id as string;
        const pending = await d.outbox.get(`${entity}:${id}`);
        if (pending) continue; // локальная правка ещё не отправлена — она новее
        const local = await t.get(id);
        if (local && local.updatedAt > (remote.updatedAt as number)) continue;
        await t.put(remote as never);
      }
    }
  });
}

let running: Promise<void> | null = null;
let again = false;

export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Сервер не знает ключ (устройство удалено как брошенное) — регистрируемся заново и отправляем все локальные данные. */
async function reRegisterAndRequeue() {
  await setMeta("registered", false);
  await setMeta("cursor", null);
  await register();
  const d = db();
  for (const entity of ENTITY_ORDER) {
    if (isServerOnly(entity)) continue; // попытки ОРТ хранит сервер — они вернутся при синхронизации
    const rows = await table(entity).toArray();
    const fields = Object.keys(ENTITY_SPECS[entity].fields);
    await d.outbox.bulkPut(
      rows.map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        const data: Record<string, unknown> = {};
        for (const f of fields) data[f] = rec[f] ?? null;
        return { key: `${entity}:${rec.id as string}`, entity, id: rec.id as string, updatedAt: rec.updatedAt as number, deleted: !!rec.deletedAt, data, attempts: 0 };
      }),
    );
  }
}

async function syncOnce() {
  if (typeof navigator !== "undefined" && navigator.webdriver) return; // роботы (скриншоты, превью) не регистрируются
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setState({ online: false });
    await countPending();
    return;
  }
  setState({ syncing: true, online: true });
  try {
    if (!(await getMeta<boolean>("registered"))) await register();
    try {
      await push();
      await pull();
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) throw e;
      await reRegisterAndRequeue();
      await push();
      await pull();
    }
    setState({ lastSyncAt: Date.now(), error: null });
    await setMeta("lastSyncAt", Date.now());
  } catch (e) {
    const offline = e instanceof TypeError; // сетевой сбой fetch
    setState({ error: offline ? null : e instanceof Error ? e.message : "Ошибка синхронизации", online: !offline });
  } finally {
    setState({ syncing: false });
    await countPending();
  }
}

let debounce: ReturnType<typeof setTimeout> | null = null;
let started = false;

export function startSyncLoop() {
  if (started) return;
  started = true;
  onLocalChange(() => {
    void countPending();
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => void syncNow(), 1200);
  });
  window.addEventListener("online", () => {
    setState({ online: true });
    void syncNow();
  });
  window.addEventListener("offline", () => setState({ online: false }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") void syncNow();
  }, 45_000);
  void getMeta<number>("lastSyncAt").then((v) => setState({ lastSyncAt: v ?? null }));
  void getMeta<boolean>("registered").then((v) => setState({ registered: !!v }));
  void syncNow();
}
