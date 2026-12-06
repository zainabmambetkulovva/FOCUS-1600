import { NextResponse } from "next/server";
import { prisma, isDbConfigured } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Публичная проверка доступности (без данных пользователя). */
export async function GET() {
  let db = false;
  if (isDbConfigured()) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      db = true;
    } catch {
      db = false;
    }
  }
  return NextResponse.json({ ok: true, db, time: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
