import { NextResponse } from "next/server";
import { prisma } from "@/lib/server/db";

export const runtime = "nodejs";

/** Изображение для урока (общий учебный контент, без личных данных). */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^img-[0-9a-f]{8}$/.test(id)) return NextResponse.json({ error: "Неверный id" }, { status: 400 });
  const a = await prisma.ortAsset.findUnique({ where: { id } });
  if (!a) return NextResponse.json({ error: "Не найдено" }, { status: 404 });
  return new NextResponse(new Uint8Array(a.data), {
    headers: {
      "Content-Type": a.mime,
      "Content-Length": String(a.size),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}
