import { NextResponse } from "next/server";
import { jsonError, noStore, verifyCronSecret } from "@/lib/server/auth";
import { runNotificationTick } from "@/lib/server/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Защищённый endpoint для внешнего планировщика (cron-job.org, каждую минуту).
 * Требует заголовок Authorization: Bearer <CRON_SECRET> (или x-cron-secret).
 */
async function handle(req: Request) {
  try {
    if (!verifyCronSecret(req)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStore });
    }
    const summary = await runNotificationTick();
    return NextResponse.json({ ok: true, at: new Date().toISOString(), ...summary }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export const GET = handle;
export const POST = handle;
