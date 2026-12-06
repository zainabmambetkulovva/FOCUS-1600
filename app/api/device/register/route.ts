import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { DEVICE_ID_RE, SECRET_RE, hashSecret, jsonError, noStore, safeEqualHex, HttpError } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Регистрация ключа устройства. Идемпотентна: повторный вызов с тем же ключом — ОК.
 * Количество устройств ограничено MAX_DEVICES (по умолчанию 5), чтобы посторонние
 * не могли использовать базу данных.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => null)) as { deviceId?: unknown; secret?: unknown; label?: unknown } | null;
    const deviceId = body?.deviceId;
    const secret = body?.secret;
    if (typeof deviceId !== "string" || !DEVICE_ID_RE.test(deviceId) || typeof secret !== "string" || !SECRET_RE.test(secret)) {
      throw new HttpError(400, "Неверный формат ключа устройства");
    }
    const hash = hashSecret(secret);
    const existing = await prisma.device.findUnique({ where: { id: deviceId } });
    if (existing) {
      if (!safeEqualHex(existing.secretHash, hash)) throw new HttpError(401, "Неверный ключ устройства");
      return NextResponse.json({ ok: true, created: false }, { headers: noStore });
    }
    const max = Number(process.env.MAX_DEVICES || 5);
    const count = await prisma.device.count();
    if (count >= max) {
      throw new HttpError(403, "Достигнут лимит устройств. Восстановите доступ по ключу восстановления или увеличьте MAX_DEVICES.");
    }
    const label = typeof body?.label === "string" ? body.label.slice(0, 120) : null;
    await prisma.device.create({ data: { id: deviceId, secretHash: hash, label } });
    return NextResponse.json({ ok: true, created: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
