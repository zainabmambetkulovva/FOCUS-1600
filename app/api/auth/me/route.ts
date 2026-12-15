import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDeviceAuth } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { deviceId } = await requireDeviceAuth(req);
    const account = await prisma.account.findUnique({ where: { deviceId }, select: { email: true, createdAt: true } });
    return NextResponse.json({ account }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
