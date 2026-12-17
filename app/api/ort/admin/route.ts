import { NextResponse } from "next/server";
import { HttpError, jsonError, noStore } from "@/lib/server/auth";
import { adminLogin, adminLogout } from "@/lib/server/admin-auth";
import { ADMIN_ENTITIES, adminBankSummary, adminDeleteAsset, adminList, adminPublish, adminSave, adminUpload, requireAdmin, type AdminEntity } from "@/lib/server/ort-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ID = /^[a-z0-9][a-z0-9_-]{0,120}$/;
const isEntity = (v: unknown): v is AdminEntity => typeof v === "string" && (ADMIN_ENTITIES as readonly string[]).includes(v);

async function guard(req: Request) {
  await requireAdmin(req);
}

export async function GET(req: Request) {
  try {
    await guard(req);
    const u = new URL(req.url).searchParams;
    const entity = u.get("entity");
    if (entity === "summary") return NextResponse.json(await adminBankSummary(), { headers: noStore });
    if (!isEntity(entity)) throw new HttpError(400, "Неизвестный тип записи");
    const opt = (k: string) => {
      const v = u.get(k);
      if (v && !ID.test(v)) throw new HttpError(400, `Неверный параметр ${k}`);
      return v;
    };
    return NextResponse.json({ items: await adminList(entity, { subjectId: opt("subjectId"), topicId: opt("topicId"), id: opt("id") }) }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: Request) {
  try {
    if (new URL(req.url).searchParams.get("login") === "1") {
      const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      return NextResponse.json(await adminLogin(req, body), { headers: noStore });
    }
    await guard(req);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) throw new HttpError(400, "Неверный JSON");
    const { action, entity } = body;
    if (action === "logout") {
      await adminLogout(req);
      return NextResponse.json({ ok: true }, { headers: noStore });
    }
    if (action === "upload") return NextResponse.json(await adminUpload(body.data), { headers: noStore });
    if (!isEntity(entity)) throw new HttpError(400, "Неизвестный тип записи");
    if (action === "save") return NextResponse.json(await adminSave(entity, body.data), { headers: noStore });
    if (typeof body.id !== "string" || !ID.test(body.id)) throw new HttpError(400, "Неверный id");
    if (action === "publish") return NextResponse.json(await adminPublish(entity, body.id, body.published === true), { headers: noStore });
    if (action === "delete" && entity === "asset") return NextResponse.json(await adminDeleteAsset(body.id), { headers: noStore });
    throw new HttpError(400, "Неизвестное действие");
  } catch (e) {
    return jsonError(e);
  }
}
