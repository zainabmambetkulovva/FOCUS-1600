import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { prisma } from "./db";
import { HttpError, hashSecret } from "./auth";
import { DUMMY_HASH, hashPassword, newPasswordError, normalizeEmail, verifyPassword } from "./password";
import { assertNotLocked, clearFailures, clientIp, recordFailure, throttleKey } from "./throttle";

const LOGIN_LIMIT = 8;
const MAX_TOKENS_PER_DEVICE = 20;

/** Регистрация: аккаунт привязывается к данным текущего устройства. */
export async function registerAccount(req: Request, deviceId: string, body: { email?: unknown; password?: unknown }) {
  const email = normalizeEmail(body.email);
  if (!email) throw new HttpError(400, "Неверный email");
  const pwErr = newPasswordError(body.password);
  if (pwErr) throw new HttpError(400, pwErr);
  const ipKey = throttleKey("reg-ip", clientIp(req));
  await assertNotLocked([ipKey]);
  if (await prisma.account.findUnique({ where: { deviceId }, select: { id: true } })) {
    throw new HttpError(409, "Это устройство уже привязано к аккаунту");
  }
  if (await prisma.account.findUnique({ where: { email }, select: { id: true } })) {
    await recordFailure([ipKey], 20);
    throw new HttpError(409, "Этот email уже зарегистрирован. Войдите в аккаунт.");
  }
  const passwordHash = await hashPassword(body.password as string);
  try {
    await prisma.account.create({ data: { id: randomUUID(), email, passwordHash, deviceId } });
  } catch {
    throw new HttpError(409, "Этот email уже зарегистрирован. Войдите в аккаунт.");
  }
  return { email };
}

/** Вход: проверка пароля и выдача нового токена доступа к данным аккаунта. */
export async function loginAccount(req: Request, body: { email?: unknown; password?: unknown; label?: unknown }) {
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" && body.password.length <= 128 ? body.password : "";
  const keys = [throttleKey("login-ip", clientIp(req)), ...(email ? [throttleKey("login-email", email)] : [])];
  await assertNotLocked(keys);
  const account = email ? await prisma.account.findUnique({ where: { email } }) : null;
  const ok = await verifyPassword(password || "-", account?.passwordHash ?? DUMMY_HASH);
  if (!account || !ok || !password) {
    await recordFailure(keys, LOGIN_LIMIT);
    throw new HttpError(401, "Неверный email или пароль");
  }
  await clearFailures(keys);
  if (account.disabledAt) throw new HttpError(403, "Аккаунт заблокирован администратором");
  const secret = randomBytes(32).toString("base64url");
  const label = typeof body.label === "string" ? body.label.slice(0, 120) : null;
  await prisma.deviceToken.create({ data: { id: randomUUID(), deviceId: account.deviceId, tokenHash: hashSecret(secret), label } });
  // Старые токены сверх лимита удаляются (самые давние по использованию).
  const extra = await prisma.deviceToken.findMany({
    where: { deviceId: account.deviceId },
    orderBy: { lastUsedAt: "desc" },
    skip: MAX_TOKENS_PER_DEVICE,
    select: { id: true },
  });
  if (extra.length) await prisma.deviceToken.deleteMany({ where: { id: { in: extra.map((t) => t.id) } } });
  return { deviceId: account.deviceId, secret, email: account.email };
}

export async function changePassword(req: Request, deviceId: string, tokenId: string | null, body: { current?: unknown; next?: unknown }) {
  const account = await prisma.account.findUnique({ where: { deviceId } });
  if (!account) throw new HttpError(404, "Аккаунт не найден");
  const keys = [throttleKey("pw-device", deviceId)];
  await assertNotLocked(keys);
  if (typeof body.current !== "string" || !(await verifyPassword(body.current, account.passwordHash))) {
    await recordFailure(keys, LOGIN_LIMIT);
    throw new HttpError(401, "Текущий пароль неверный");
  }
  const err = newPasswordError(body.next);
  if (err) throw new HttpError(400, err);
  await prisma.account.update({ where: { id: account.id }, data: { passwordHash: await hashPassword(body.next as string) } });
  // Другие входы завершаются, текущий остаётся.
  await prisma.deviceToken.deleteMany({ where: { deviceId, ...(tokenId ? { id: { not: tokenId } } : {}) } });
  await clearFailures(keys);
}

/** Смена email (нужен текущий пароль). */
export async function changeEmail(deviceId: string, body: { password?: unknown; email?: unknown }) {
  const account = await prisma.account.findUnique({ where: { deviceId } });
  if (!account) throw new HttpError(404, "Аккаунт не найден");
  const email = normalizeEmail(body.email);
  if (!email) throw new HttpError(400, "Неверный email");
  const keys = [throttleKey("pw-device", deviceId)];
  await assertNotLocked(keys);
  if (typeof body.password !== "string" || !(await verifyPassword(body.password, account.passwordHash))) {
    await recordFailure(keys, LOGIN_LIMIT);
    throw new HttpError(401, "Пароль неверный");
  }
  if (email === account.email) return { email };
  if (await prisma.account.findUnique({ where: { email }, select: { id: true } })) throw new HttpError(409, "Этот email уже используется другим аккаунтом");
  try {
    await prisma.account.update({ where: { id: account.id }, data: { email } });
  } catch {
    throw new HttpError(409, "Этот email уже используется другим аккаунтом");
  }
  await clearFailures(keys);
  return { email };
}
