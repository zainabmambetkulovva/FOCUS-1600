import { NextResponse } from "next/server";
import { jsonError, noStore } from "@/lib/server/auth";
import { loginAccount } from "@/lib/server/account";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Вход по email и паролю (без ключа устройства): возвращает ключ доступа к данным аккаунта. */
export async function POST(req: Request) {
  try {
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const r = await loginAccount(req, body);
    return NextResponse.json({ ok: true, ...r }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}
