import { NextResponse } from "next/server";
import { jsonError, noStore, requireDeviceAuth } from "@/lib/server/auth";
import { changeEmail } from "@/lib/server/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { deviceId } = await requireDeviceAuth(req);
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    return NextResponse.json({ ok: true, ...(await changeEmail(deviceId, body)) }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
