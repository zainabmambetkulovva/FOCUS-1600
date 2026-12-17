import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { ADMIN_EMAIL_SHA256 } from "../admin-id";
import { HttpError, hashSecret } from "./auth";
import { DUMMY_HASH, normalizeEmail, verifyPassword } from "./password";
import { assertNotLocked, clearFailures, clientIp, recordFailure, throttleKey } from "./throttle";

/**
 * Вход в админ-панель — только владелец по email и паролю.
 * В коде нет ни email, ни пароля в открытом виде: хранится SHA-256 email и scrypt-хеш пароля.
 * Переопределение без изменения кода: ADMIN_EMAIL (адрес) и ADMIN_PASSWORD_HASH (scrypt$…).
 */

const DEFAULT_PASSWORD_HASH = "scrypt$131072$8$1$7EgZ_cjztKD5RTapyRjr5A$0cUjbEyWxarLH5iXk90LmBPnym-tuXlz9867wHIMf_E";
const SESSION_MS = 12 * 60 * 60_000;
const ADMIN_LIMIT = 5;

function emailMatches(email: string): boolean {
  const envEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  const expected = createHash("sha256").update(envEmail ?? "").digest("hex");
  const want = envEmail ? expected : ADMIN_EMAIL_SHA256;
  const got = createHash("sha256").update(email).digest("hex");
  return timingSafeEqual(Buffer.from(want, "hex"), Buffer.from(got, "hex"));
}

export async function adminLogin(req: Request, body: { email?: unknown; password?: unknown }) {
  const keys = [throttleKey("admin-ip", clientIp(req)), "admin-global"];
  await assertNotLocked([keys[0]]);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" && body.password.length <= 128 ? body.password : "";
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim() || DEFAULT_PASSWORD_HASH;
  const okEmail = !!email && emailMatches(email);
  const okPassword = await verifyPassword(password || "-", okEmail ? hash : DUMMY_HASH);
  if (!okEmail || !okPassword || !password) {
    await recordFailure([keys[0]], ADMIN_LIMIT);
    throw new HttpError(401, "Неверный email или пароль администратора");
  }
  await clearFailures([keys[0]]);
  const token = randomBytes(32).toString("base64url");
  await prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await prisma.adminSession.create({ data: { id: randomUUID(), tokenHash: hashSecret(token), expiresAt: new Date(Date.now() + SESSION_MS) } });
  return { token, expiresAt: Date.now() + SESSION_MS };
}

/** Проверяет сессию администратора и возвращает её токен. */
export async function requireAdmin(req: Request): Promise<string> {
  const token = req.headers.get("x-admin-token")?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new HttpError(401, "Войдите в админ-панель");
  const s = await prisma.adminSession.findUnique({ where: { tokenHash: hashSecret(token) } });
  if (!s || s.expiresAt.getTime() < Date.now()) throw new HttpError(401, "Сессия администратора истекла — войдите снова");
  return token;
}

export async function adminLogout(req: Request) {
  const token = req.headers.get("x-admin-token")?.trim() ?? "";
  if (token) await prisma.adminSession.deleteMany({ where: { tokenHash: hashSecret(token) } });
}
