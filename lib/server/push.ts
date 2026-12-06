import "server-only";
import webpush from "web-push";
import { prisma } from "./db";

let configured: boolean | null = null;

export function vapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
}

export function isPushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = vapidPublicKey();
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:focus1600@example.invalid";
  if (!pub || !priv) {
    configured = false;
    return false;
  }
  try {
    webpush.setVapidDetails(subject, pub, priv);
    configured = true;
  } catch (e) {
    console.error("VAPID config error", e);
    configured = false;
  }
  return configured;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  silent?: boolean;
}

/**
 * Отправляет уведомление на все подписки устройства.
 * Недействительные подписки (404/410) удаляются.
 */
export async function sendToDevice(deviceId: string, payload: PushPayload): Promise<{ delivered: number; failed: number; removed: number }> {
  if (!isPushConfigured()) return { delivered: 0, failed: 0, removed: 0 };
  const subs = await prisma.pushSubscription.findMany({ where: { deviceId } });
  let delivered = 0;
  let failed = 0;
  let removed = 0;
  const body = JSON.stringify(payload);
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
          { TTL: 60 * 30, urgency: "high", topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined },
        );
        delivered++;
        await prisma.pushSubscription.update({ where: { id: s.id }, data: { lastSuccessAt: new Date(), failCount: 0 } });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
          removed++;
        } else {
          failed++;
          const updated = await prisma.pushSubscription
            .update({ where: { id: s.id }, data: { failCount: { increment: 1 } } })
            .catch(() => null);
          if (updated && updated.failCount >= 10) {
            await prisma.pushSubscription.delete({ where: { id: s.id } }).catch(() => undefined);
            removed++;
          }
          console.error("push failed", status, (e as Error).message);
        }
      }
    }),
  );
  return { delivered, failed, removed };
}
