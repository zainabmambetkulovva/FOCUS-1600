"use client";
import { getMeta, setMeta } from "./db";

/**
 * Криптографически стойкий ключ устройства создаётся автоматически при первом запуске:
 * deviceId — UUID v4, secret — 32 случайных байта (base64url, 43 символа).
 * Ключ хранится в IndexedDB и дублируется в localStorage. Пароли и регистрация не нужны.
 */
export interface DeviceCreds {
  deviceId: string;
  secret: string;
}

const LS_KEY = "focus1600.device";

function b64url(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function generateCreds(): DeviceCreds {
  return { deviceId: uuid(), secret: b64url(crypto.getRandomValues(new Uint8Array(32))) };
}

let cached: DeviceCreds | null = null;

function validCreds(c: unknown): c is DeviceCreds {
  const x = c as DeviceCreds;
  return !!x && /^[0-9a-f-]{36}$/.test(x.deviceId ?? "") && /^[A-Za-z0-9_-]{43}$/.test(x.secret ?? "");
}

export async function getCreds(): Promise<DeviceCreds> {
  if (cached) return cached;
  let c = await getMeta<DeviceCreds>("device");
  if (!validCreds(c)) {
    try {
      const ls = localStorage.getItem(LS_KEY);
      if (ls) c = JSON.parse(ls);
    } catch {
      /* недоступно */
    }
  }
  if (!validCreds(c)) {
    c = generateCreds();
  }
  await saveCreds(c);
  return c;
}

export async function saveCreds(c: DeviceCreds) {
  cached = c;
  await setMeta("device", c);
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(c));
  } catch {
    /* приватный режим */
  }
}

export function peekCreds(): DeviceCreds | null {
  return cached;
}

/** Ключ восстановления: одна строка, которую можно сохранить в менеджере паролей. */
export function encodeRecoveryKey(c: DeviceCreds): string {
  return `F1600-${c.deviceId}.${c.secret}`;
}

export function decodeRecoveryKey(key: string): DeviceCreds | null {
  const m = /^F1600-([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/.exec(key.trim());
  if (!m) return null;
  return { deviceId: m[1], secret: m[2] };
}

export function authHeader(c: DeviceCreds): string {
  return `Device ${c.deviceId}.${c.secret}`;
}
