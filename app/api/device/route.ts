import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDevice } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const device = await prisma.device.findUnique({
      where: { id: deviceId },
      select: { id: true, createdAt: true, lastSeenAt: true, _count: { select: { pushSubscriptions: true } } },
    });
    return NextResponse.json({ device }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

/** Полное удаление устройства и всех его данных (каскадно). */
export async function DELETE(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    // Данные аккаунта не удаляются этим запросом (например, при входе с другого устройства).
    if (await prisma.account.findUnique({ where: { deviceId }, select: { id: true } })) {
      return NextResponse.json({ error: "Устройство привязано к аккаунту — удаление отклонено" }, { status: 409, headers: noStore });
    }
    await prisma.device.delete({ where: { id: deviceId } });
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
