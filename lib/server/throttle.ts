import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "./db";
import { HttpError } from "./auth";

/** Ограничение неудачных попыток: `limit` ошибок за 15 минут → блокировка на 15 минут. Хранится в БД (работает на serverless). */
const WINDOW_MS = 15 * 60_000;

export function clientIp(req: Request): string {
  const xf = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (xf || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

export function throttleKey(kind: string, value: string): string {
  return `${kind}:${createHash("sha256").update(value).digest("hex").slice(0, 32)}`;
}

export async function assertNotLocked(keys: string[]) {
  const rows = await prisma.authThrottle.findMany({ where: { key: { in: keys } } });
  const until = Math.max(0, ...rows.map((r) => r.lockedUntil?.getTime() ?? 0));
  if (until > Date.now()) {
    const min = Math.ceil((until - Date.now()) / 60_000);
    throw new HttpError(429, `Слишком много неудачных попыток. Попробуйте через ${min} мин.`);
  }
}

export async function recordFailure(keys: string[], limit: number) {
  const now = new Date();
  for (const key of keys) {
    const row = await prisma.authThrottle.findUnique({ where: { key } });
    const fresh = !row || now.getTime() - row.windowStart.getTime() > WINDOW_MS;
    const failures = fresh ? 1 : row.failures + 1;
    const lockedUntil = failures >= limit ? new Date(now.getTime() + WINDOW_MS) : fresh ? null : row.lockedUntil;
    await prisma.authThrottle.upsert({
      where: { key },
      create: { key, failures, windowStart: now, lockedUntil },
      update: { failures, windowStart: fresh ? now : row.windowStart, lockedUntil },
    });
  }
  // Задержка замедляет перебор.
  await new Promise((r) => setTimeout(r, 500));
}

export async function clearFailures(keys: string[]) {
  await prisma.authThrottle.deleteMany({ where: { key: { in: keys } } });
}
