import { NextResponse } from "next/server";
import { jsonError, noStore, requireDevice, HttpError } from "@/lib/server/auth";
import { applyOps, parseOps, pullChanges } from "@/lib/server/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Отправка изменений из офлайн-очереди. Идемпотентно (id задаёт клиент, LWW по updatedAt). */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = await req.json().catch(() => {
      throw new HttpError(400, "Неверный JSON");
    });
    const ops = parseOps(body);
    const results = await applyOps(deviceId, ops);
    return NextResponse.json({ results, serverTime: Date.now() }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

/** Загрузка изменений с сервера начиная с курсора since (ISO). */
export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const sinceRaw = new URL(req.url).searchParams.get("since");
    const sinceMs = sinceRaw ? Date.parse(sinceRaw) : NaN;
    const result = await pullChanges(deviceId, Number.isFinite(sinceMs) ? new Date(sinceMs) : null);
    return NextResponse.json({ ...result, serverTime: Date.now() }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
