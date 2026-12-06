import { NextResponse } from "next/server";
import { jsonError, noStore, requireDevice, HttpError } from "@/lib/server/auth";
import { applyOps, exportDevice } from "@/lib/server/sync";
import { ENTITY_ORDER, LEGACY_ENTITY, isEntityName, type SyncOp } from "@/lib/entities";
import { parseOps } from "@/lib/server/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Экспорт всех данных устройства с сервера (источник истины — PostgreSQL). */
export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const data = await exportDevice(deviceId);
    return NextResponse.json(
      { app: "FOCUS 1600", format: 1, exportedAt: new Date().toISOString(), data },
      { headers: noStore },
    );
  } catch (e) {
    return jsonError(e);
  }
}

/**
 * Импорт резервной копии. Записи применяются как синхронизация (LWW),
 * поэтому повторный импорт не создаёт дублей. Чужие записи отклоняются.
 */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = (await req.json().catch(() => null)) as { data?: Record<string, unknown[]> } | null;
    if (!body?.data || typeof body.data !== "object") throw new HttpError(400, "Неверный формат резервной копии");
    const ops: SyncOp[] = [];
    for (const entity of ENTITY_ORDER) {
      const rows = body.data[entity];
      if (!Array.isArray(rows)) continue;
      if (!isEntityName(entity)) continue;
      for (const r of rows as Record<string, unknown>[]) {
        if (!r || typeof r.id !== "string") continue;
        ops.push({
          opId: `import:${entity}:${r.id}`,
          entity,
          id: r.id,
          updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now(),
          deleted: false,
          data: r,
        });
      }
    }
    // Резервные копии старых версий (например, satError → errorJournal).
    for (const legacy of Object.keys(LEGACY_ENTITY)) {
      const rows = body.data[legacy];
      if (!Array.isArray(rows)) continue;
      const raw = (rows as Record<string, unknown>[])
        .filter((r) => r && typeof r.id === "string")
        .map((r) => ({ opId: `import:${legacy}:${r.id}`, entity: legacy, id: r.id, updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : Date.now(), deleted: false, data: r }));
      for (let i = 0; i < raw.length; i += 200) ops.push(...parseOps({ ops: raw.slice(i, i + 200) }));
    }
    if (ops.length > 50_000) throw new HttpError(413, "Слишком большая резервная копия");
    const results = await applyOps(deviceId, ops);
    const summary = {
      applied: results.filter((r) => r.status === "applied").length,
      stale: results.filter((r) => r.status === "stale").length,
      rejected: results.filter((r) => r.status === "rejected").length,
    };
    return NextResponse.json({ ok: true, ...summary }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
