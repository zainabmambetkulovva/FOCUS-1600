import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";
import { jsonError, noStore, requireDevice } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Системные пресеты режимов A–D из seed (для «Восстановить стандартный режим»). */
export async function GET(req: Request) {
  try {
    await requireDevice(req);
    const presets = await prisma.scheduleTemplate.findMany({
      where: { isPreset: true, deviceId: null },
      orderBy: { sortOrder: "asc" },
      include: { items: { orderBy: { sortOrder: "asc" } } },
    });
    return NextResponse.json(
      {
        presets: presets.map((p) => ({
          code: p.code,
          name: p.name,
          description: p.description,
          color: p.color,
          hasSchool: p.hasSchool,
          hasWork: p.hasWork,
          isWeekend: p.isWeekend,
          items: p.items.map((i) => ({
            title: i.title,
            startMin: i.startMin,
            endMin: i.endMin,
            category: i.category,
            notify: i.notify,
            sortOrder: i.sortOrder,
          })),
        })),
      },
      { headers: noStore },
    );
  } catch (e) {
    return jsonError(e);
  }
}
