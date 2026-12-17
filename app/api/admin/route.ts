import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore } from "@/lib/server/auth";
import { requireAdmin } from "@/lib/server/admin-auth";
import {
  adminChangeEmail, adminClearLock, adminDeleteStudent, adminEndOtherSessions, adminOverview, adminRevokeTokens,
  adminSecurity, adminSetDisabled, adminSetPassword, adminStudent, adminStudents,
} from "@/lib/server/admin-users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Управление учениками и безопасностью. Доступ только с действующей сессией администратора (X-Admin-Token). */
export async function GET(req: Request) {
  try {
    const token = await requireAdmin(req);
    const u = new URL(req.url).searchParams;
    const view = u.get("view");
    if (view === "overview") return NextResponse.json(await adminOverview(), { headers: noStore });
    if (view === "students") return NextResponse.json({ items: await adminStudents() }, { headers: noStore });
    if (view === "student") return NextResponse.json(await adminStudent(u.get("id")), { headers: noStore });
    if (view === "security") return NextResponse.json(await adminSecurity(token), { headers: noStore });
    throw new HttpError(400, "Неизвестный раздел");
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    const token = await requireAdmin(req);
    const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    switch (b.action) {
      case "setPassword": return NextResponse.json(await adminSetPassword(b.id, b.password), { headers: noStore });
      case "revokeTokens": return NextResponse.json(await adminRevokeTokens(b.id), { headers: noStore });
      case "setDisabled": return NextResponse.json(await adminSetDisabled(b.id, b.disabled), { headers: noStore });
      case "changeEmail": return NextResponse.json(await adminChangeEmail(b.id, b.email), { headers: noStore });
      case "deleteStudent": return NextResponse.json(await adminDeleteStudent(b.id, b.confirm), { headers: noStore });
      case "endOtherSessions": return NextResponse.json(await adminEndOtherSessions(token), { headers: noStore });
      case "clearLock": return NextResponse.json(await adminClearLock(b.key), { headers: noStore });
      default: throw new HttpError(400, "Неизвестное действие");
    }
  } catch (e) {
    return jsonError(e);
  }
}
