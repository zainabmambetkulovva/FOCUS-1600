import { NextResponse } from "next/server";
import { prisma, isDbConfigured } from "@/lib/server/db";
import { jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { isPushConfigured, vapidPublicKey } from "@/lib/server/push";
import { HEARTBEAT_ID } from "@/lib/server/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Честный статус настройки уведомлений для текущего устройства. Секреты не раскрываются. */
export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const [subs, hb, lastSent] = await Promise.all([
      prisma.pushSubscription.count({ where: { deviceId } }),
      prisma.schedulerHeartbeat.findUnique({ where: { id: HEARTBEAT_ID } }),
      prisma.notificationLog.findFirst({ where: { deviceId, status: "sent" }, orderBy: { sentAt: "desc" } }),
    ]);
    const lastRun = hb?.lastRunAt?.getTime() ?? null;
    return NextResponse.json(
      {
        database: isDbConfigured(),
        vapidConfigured: isPushConfigured(),
        vapidPublicKey: vapidPublicKey(),
        cronSecretConfigured: !!process.env.CRON_SECRET && process.env.CRON_SECRET.length >= 16,
        schedulerLastRunAt: lastRun,
        schedulerActive: lastRun !== null && Date.now() - lastRun < 10 * 60_000,
        schedulerLastError: hb?.lastError ?? null,
        subscriptions: subs,
        lastNotificationAt: lastSent?.sentAt.getTime() ?? null,
        serverTime: Date.now(),
      },
      { headers: noStore },
    );
  } catch (e) {
    return jsonError(e);
  }
}
