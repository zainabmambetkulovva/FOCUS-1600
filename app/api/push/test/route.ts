import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDevice, HttpError } from "@/lib/server/auth";
import { isPushConfigured, sendToDevice } from "@/lib/server/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Тестовое уведомление на все подписки текущего устройства. Ограничение: 1 раз в 10 секунд. */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    if (!isPushConfigured()) throw new HttpError(503, "На сервере не настроены VAPID-ключи");
    const recent = await prisma.notificationLog.findFirst({
      where: { deviceId, key: { startsWith: "test:" }, sentAt: { gt: new Date(Date.now() - 10_000) } },
    });
    if (recent) throw new HttpError(429, "Подождите несколько секунд");
    const settings = await prisma.settings.findUnique({ where: { deviceId } });
    const key = `test:${Date.now()}`;
    const payload = {
      title: "FOCUS 1600",
      body: "Тестовое уведомление: всё работает ✨",
      url: "/settings",
      tag: key,
      silent: settings ? !settings.soundEnabled : false,
    };
    const r = await sendToDevice(deviceId, payload);
    await prisma.notificationLog.create({
      data: {
        deviceId,
        key,
        title: payload.title,
        body: payload.body,
        scheduledFor: new Date(),
        status: r.delivered ? "sent" : "failed",
        delivered: r.delivered,
      },
    });
    if (!r.delivered) {
      throw new HttpError(r.removed ? 410 : 502, r.removed ? "Подписка недействительна — включите уведомления заново" : "Нет активных подписок или push-сервис отклонил запрос");
    }
    return NextResponse.json({ ok: true, ...r }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
