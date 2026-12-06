import { NextResponse } from "next/server";
import { checkCronSecret, jsonError, noStore } from "@/lib/server/auth";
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
    const auth = checkCronSecret(req);
    if (auth !== "ok") {
      console.warn(`cron/notify отклонён: ${auth}`);
      const error =
        auth === "missing"
          ? "Unauthorized: нет заголовка Authorization (Расширенное → Заголовки)"
          : "Unauthorized: секрет не совпадает с CRON_SECRET";
      return NextResponse.json({ error }, { status: 401, headers: noStore });
    }
    const summary = await runNotificationTick();
    return NextResponse.json({ ok: true, at: new Date().toISOString(), ...summary }, { headers: noStore });
  } catch (e) {
    return jsonError(e);
  }
}

export const GET = handle;
export const POST = handle;
