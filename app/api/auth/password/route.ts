import { NextResponse } from "next/server";
import { jsonError, noStore, requireDeviceAuth } from "@/lib/server/auth";
import { changePassword } from "@/lib/server/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { deviceId, tokenId } = await requireDeviceAuth(req);
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    await changePassword(req, deviceId, tokenId, body);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
