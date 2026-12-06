import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDevice, HttpError } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface SubBody {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
}

function parseSub(body: SubBody | null) {
  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const auth = body?.keys?.auth;
  if (typeof endpoint !== "string" || !/^https:\/\//.test(endpoint) || endpoint.length > 1000) {
    throw new HttpError(400, "Неверный endpoint подписки");
  }
  if (typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100) {
    throw new HttpError(400, "Неверные ключи подписки");
  }
  return { endpoint, p256dh, auth };
}

export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const sub = parseSub((await req.json().catch(() => null)) as SubBody | null);
    const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;
    const existing = await prisma.pushSubscription.findUnique({ where: { endpoint: sub.endpoint } });
    if (existing && existing.deviceId !== deviceId) {
      // Endpoint уникален для браузера; переносим подписку на текущее (восстановленное) устройство.
      await prisma.pushSubscription.delete({ where: { id: existing.id } });
    }
    await prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: { deviceId, ...sub, userAgent },
      update: { p256dh: sub.p256dh, auth: sub.auth, userAgent, failCount: 0 },
    });
    const count = await prisma.pushSubscription.count({ where: { deviceId } });
    return NextResponse.json({ ok: true, subscriptions: count }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
    if (typeof body?.endpoint === "string") {
      await prisma.pushSubscription.deleteMany({ where: { deviceId, endpoint: body.endpoint } });
    } else {
      await prisma.pushSubscription.deleteMany({ where: { deviceId } });
    }
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
