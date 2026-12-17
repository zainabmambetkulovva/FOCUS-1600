import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "./db";

/**
 * Аутентификация устройства без регистрации.
 * Клиент при первом запуске создаёт deviceId (UUID) и секрет (32 случайных байта, base64url)
 * и отправляет их в заголовке: Authorization: Device <deviceId>.<secret>
 * На сервере хранится только SHA-256 хеш секрета.
 */
export const DEVICE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;

export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length || ba.length === 0) return false;
  return timingSafeEqual(ba, bb);
}

export function parseAuthHeader(header: string | null): { deviceId: string; secret: string } | null {
  if (!header) return null;
  const m = /^Device\s+([^.\s]+)\.(\S+)$/.exec(header.trim());
  if (!m) return null;
  const [, deviceId, secret] = m;
  if (!DEVICE_ID_RE.test(deviceId) || !SECRET_RE.test(secret)) return null;
  return { deviceId, secret };
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Проверяет ключ: основной секрет устройства или токен входа по email/паролю (DeviceToken).
 * Возвращает deviceId и id токена (null — основной ключ устройства).
 */
export async function requireDeviceAuth(req: Request): Promise<{ deviceId: string; tokenId: string | null }> {
  const creds = parseAuthHeader(req.headers.get("authorization"));
  if (!creds) throw new HttpError(401, "Нет ключа устройства");
  const hash = hashSecret(creds.secret);
  const device = await prisma.device.findUnique({ where: { id: creds.deviceId }, select: { id: true, secretHash: true, lastSeenAt: true, account: { select: { disabledAt: true } } } });
  if (!device) throw new HttpError(401, "Неверный ключ устройства");
  if (device.account?.disabledAt) throw new HttpError(403, "Аккаунт заблокирован администратором");
  let tokenId: string | null = null;
  if (!safeEqualHex(device.secretHash, hash)) {
    const token = await prisma.deviceToken.findUnique({ where: { tokenHash: hash }, select: { id: true, deviceId: true, lastUsedAt: true } });
    if (!token || token.deviceId !== device.id) throw new HttpError(401, "Неверный ключ устройства");
    tokenId = token.id;
    if (Date.now() - token.lastUsedAt.getTime() > 5 * 60_000) {
      await prisma.deviceToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
    }
  }
  if (Date.now() - device.lastSeenAt.getTime() > 5 * 60_000) {
    await prisma.device.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return { deviceId: device.id, tokenId };
}

/** Возвращает deviceId проверенного устройства или бросает HttpError(401). */
export async function requireDevice(req: Request): Promise<string> {
  return (await requireDeviceAuth(req)).deviceId;
}

export function jsonError(e: unknown): NextResponse {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  const message = e instanceof Error && process.env.NODE_ENV !== "production" ? e.message : "Внутренняя ошибка сервера";
  return NextResponse.json({ error: message }, { status: 500 });
}

/** Проверка секрета планировщика: Authorization: Bearer <CRON_SECRET> или заголовок x-cron-secret. */
/** Извлекает секрет из заголовка, прощая мелкие ошибки ввода (регистр, кавычки, пробелы, «Authorization:» в значении). */
export function extractCronSecret(req: Request): string | null {
  const raw = req.headers.get("authorization") ?? req.headers.get("x-cron-secret");
  if (!raw) return null;
  let v = raw.trim().replace(/^authorization\s*:\s*/i, "").replace(/^bearer\s+/i, "").trim();
  v = v.replace(/^["'<]+|["'>]+$/g, "").trim();
  return v || null;
}

/** "ok" | "missing" (заголовка нет) | "invalid" (секрет не совпал) */
export function checkCronSecret(req: Request): "ok" | "missing" | "invalid" {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected || expected.length < 16) return "invalid";
  const provided = extractCronSecret(req);
  if (!provided) return "missing";
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) ? "ok" : "invalid";
}

export function verifyCronSecret(req: Request): boolean {
  return checkCronSecret(req) === "ok";
}

export const noStore = { "Cache-Control": "no-store" };
