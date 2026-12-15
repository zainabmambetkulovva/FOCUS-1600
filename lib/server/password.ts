import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";

/** Хеш пароля: scrypt$N$r$p$соль$хеш (base64url). Пароль в открытом виде не хранится и не логируется. */
const KEYLEN = 32;

function scrypt(password: string, salt: Buffer, opts: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scryptCb(password.normalize("NFKC"), salt, KEYLEN, { ...opts, maxmem: 256 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string, N = 1 << 15): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, { N, r: 8, p: 1 });
  return ["scrypt", N, 8, 1, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!Number.isInteger(N) || N < 1 << 14 || N > 1 << 18 || r !== 8 || p !== 1) return false;
  const salt = Buffer.from(parts[4], "base64url");
  const expected = Buffer.from(parts[5], "base64url");
  if (expected.length !== KEYLEN) return false;
  const key = await scrypt(password, salt, { N, r, p });
  return timingSafeEqual(key, expected);
}

/** Хеш-заглушка: проверка для несуществующего email занимает столько же времени. */
export const DUMMY_HASH = ["scrypt", 32768, 8, 1, "AAAAAAAAAAAAAAAAAAAAAA", "A".repeat(43)].join("$");

export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@.]{2,24}$/;

export function normalizeEmail(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const e = v.trim().toLowerCase();
  return e.length <= 200 && EMAIL_RE.test(e) ? e : null;
}

/** Возвращает текст ошибки или null, если пароль подходит. */
export function newPasswordError(v: unknown): string | null {
  if (typeof v !== "string" || v.length < 8) return "Пароль должен быть не короче 8 символов";
  if (v.length > 128) return "Пароль слишком длинный";
  return null;
}
