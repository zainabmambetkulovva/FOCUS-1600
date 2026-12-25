import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { transcribe } from "@/lib/server/talk";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Распознавание речи: короткая запись из браузера → текст (Groq Whisper). Запись нигде не сохраняется. */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const form = await req.formData().catch(() => null);
    const file = form?.get("audio");
    if (!(file instanceof File)) throw new HttpError(400, "Нет аудио");
    const hint = typeof form?.get("lang") === "string" ? (form!.get("lang") as string) : null;
    return NextResponse.json(await transcribe(deviceId, file, hint), { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
