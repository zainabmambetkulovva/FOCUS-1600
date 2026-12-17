import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { DEVICE_ID_RE, SECRET_RE, hashSecret, jsonError, noStore, safeEqualHex, HttpError } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Регистрация ключа устройства. Идемпотентна: повторный вызов с тем же ключом — ОК.
 * Количество устройств ограничено MAX_DEVICES (по умолчанию 30), чтобы посторонние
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
    const max = Number(process.env.MAX_DEVICES || 30);
    let count = await prisma.device.count();
    if (count >= max) {
      await pruneAbandonedDevices();
      count = await prisma.device.count();
    }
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

/**
 * Брошенные устройства: открыты один раз (например, роботом превью/скриншотов),
 * активны < 10 минут, не заходили больше часа и не содержат пользовательских данных.
 * Если такое устройство всё же вернётся, клиент перерегистрируется и заново отправит локальные данные.
 */
async function pruneAbandonedDevices() {
  const hourAgo = new Date(Date.now() - 60 * 60_000);
  const candidates = await prisma.device.findMany({
    where: {
      lastSeenAt: { lt: hourAgo },
      pushSubscriptions: { none: {} },
      taskCompletions: { none: {} },
      studySessions: { none: {} },
      satResults: { none: {} },
      errorJournal: { none: {} },
      lessonProgress: { none: {} },
      assessmentAttempts: { none: {} },
      habitLogs: { none: {} },
      vocabularyReviews: { none: {} },
      studentProfile: { is: null },
      ortAttempts: { none: {} },
      ortPractice: { none: {} },
      topicMastery: { none: {} },
      account: { is: null },
      tokens: { none: {} },
    },
    select: { id: true, createdAt: true, lastSeenAt: true },
    take: 100,
  });
  const ids = candidates.filter((d) => d.lastSeenAt.getTime() - d.createdAt.getTime() < 10 * 60_000).map((d) => d.id);
  if (ids.length) await prisma.device.deleteMany({ where: { id: { in: ids } } });
}
