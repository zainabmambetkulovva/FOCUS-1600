import { NextResponse } from "next/server";
import { jsonError, noStore, requireDevice, HttpError } from "@/lib/server/auth";
import { resetProgress } from "@/lib/server/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Сброс прогресса. Требует подтверждения { confirm: "СБРОС" }. Шаблоны, привычки и настройки сохраняются. */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
    if (body?.confirm !== "СБРОС") throw new HttpError(400, "Требуется подтверждение");
    await resetProgress(deviceId);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
