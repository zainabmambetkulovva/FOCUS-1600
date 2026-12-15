import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDeviceAuth } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Выход: токен этого входа удаляется. Основной ключ устройства не удаляется (данные остаются в аккаунте). */
export async function POST(req: Request) {
  try {
    const { tokenId } = await requireDeviceAuth(req);
    if (tokenId) await prisma.deviceToken.delete({ where: { id: tokenId } }).catch(() => undefined);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
