import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { deleteSession, getSession, listSessions, talk, talkInput, talkStatus } from "@/lib/server/talk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const url = new URL(req.url);
    const id = url.searchParams.get("session");
    if (id) return NextResponse.json(await getSession(deviceId, id), { headers: noStore });
    return NextResponse.json({ ...talkStatus(), sessions: await listSessions(deviceId) }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = talkInput.safeParse(await req.json().catch(() => null));
    if (!body.success) throw new HttpError(400, body.error.issues[0]?.message ?? "Неверные данные");
    return NextResponse.json(await talk(deviceId, body.data), { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const id = new URL(req.url).searchParams.get("session");
    if (!id) throw new HttpError(400, "Не указан разговор");
    await deleteSession(deviceId, id);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
