import { NextResponse } from "next/server";
import { jsonError, noStore, requireDevice } from "@/lib/server/auth";
import { getCatalog } from "@/lib/server/ort";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Каталог ОРТ: предметы, разделы, темы, уроки (без текста), тесты и размер банка по темам. Без ответов. */
export async function GET(req: Request) {
  try {
    await requireDevice(req);
    return NextResponse.json(await getCatalog(), { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
