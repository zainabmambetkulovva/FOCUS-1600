import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { finishAttempt, getAttempt, parseAnswers, saveAnswers, startAttempt } from "@/lib/server/ort";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEST_ID = /^[a-z0-9][a-z0-9_-]{0,120}$/;
const ATTEMPT_ID = /^ort-[0-9a-f-]{36}$/;

/**
 * Попытка теста ОРТ:
 *   { action: "start", testId, lang }   — отбор заданий (без правильных ответов);
 *   { action: "save", id, answers }      — автосохранение ответов;
 *   { action: "submit", id, answers }    — завершение, проверка и отчёт на сервере.
 */
export async function POST(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") throw new HttpError(400, "Неверный JSON");
    const action = body.action;
    if (action === "start") {
      if (typeof body.testId !== "string" || !TEST_ID.test(body.testId)) throw new HttpError(400, "Неверный тест");
      return NextResponse.json(await startAttempt(deviceId, body.testId, body.lang), { headers: noStore });
    }
    if (typeof body.id !== "string" || !ATTEMPT_ID.test(body.id)) throw new HttpError(400, "Неверная попытка");
    const answers = parseAnswers(body.answers);
    if (action === "save") return NextResponse.json(await saveAnswers(deviceId, body.id, answers), { headers: noStore });
    if (action === "submit") return NextResponse.json(await finishAttempt(deviceId, body.id, answers), { headers: noStore });
    throw new HttpError(400, "Неизвестное действие");
  } catch (e) {
    return jsonError(e);
  }
}

export async function GET(req: Request) {
  try {
    const deviceId = await requireDevice(req);
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!ATTEMPT_ID.test(id)) throw new HttpError(400, "Неверная попытка");
    return NextResponse.json(await getAttempt(deviceId, id), { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
