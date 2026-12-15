import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { getLesson } from "@/lib/server/ort";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await requireDevice(req);
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)) throw new HttpError(400, "Неверный id урока");
    return NextResponse.json(await getLesson(id), { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
