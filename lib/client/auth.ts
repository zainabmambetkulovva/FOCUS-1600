"use client";
/**
 * Аккаунт ученика: вход по email и паролю.
 * Данные по-прежнему хранятся по ключу устройства; вход с нового устройства получает
 * отдельный ключ доступа к тем же данным (пароль в браузере не сохраняется).
 */
import { db, getMeta, setMeta } from "./db";
import { generateCreds, getCreds, saveCreds } from "./device";
import { api, ApiError, register, syncNow } from "./sync";
import { wipeLocal } from "./bootstrap";
import { seedLocal } from "./seed";

export interface AccountInfo {
  email: string;
  /** Как получен ключ: "device" — основной ключ этого устройства, "token" — вход по паролю. */
  via: "device" | "token";
}

export const getAccount = () => getMeta<AccountInfo>("account");

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, json.error ?? `Ошибка ${res.status}`);
  return json;
}

function ensureOnline() {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("Нужен интернет: регистрация и вход проверяются на сервере");
}

/** Проверка на сервере: привязано ли текущее устройство к аккаунту (например, после переустановки). */
export async function refreshAccount(): Promise<AccountInfo | null> {
  const local = await getAccount();
  if (typeof navigator !== "undefined" && !navigator.onLine) return local ?? null;
  try {
    if (!(await getMeta<boolean>("registered"))) {
      if (local) return local;
      await register();
    }
    const r = await api<{ account: { email: string } | null }>("/api/auth/me");
    if (r.account) {
      const info: AccountInfo = { email: r.account.email, via: local?.via ?? "device" };
      await setMeta("account", info);
      return info;
    }
    if (local) await setMeta("account", null);
    return null;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && local?.via === "token") {
      // Вход завершён на другом устройстве или пароль изменён.
      await setMeta("account", null);
      return null;
    }
    return local ?? null;
  }
}

/** Регистрация: аккаунт создаётся для данных этого устройства. */
export async function registerAccount(email: string, password: string): Promise<AccountInfo> {
  ensureOnline();
  if (!(await getMeta<boolean>("registered"))) await register();
  const r = await api<{ email: string }>("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password }) });
  const info: AccountInfo = { email: r.email, via: "device" };
  await setMeta("account", info);
  void syncNow();
  return info;
}

/** Вход: локальные данные этого устройства заменяются данными аккаунта. */
export async function loginAccount(email: string, password: string): Promise<AccountInfo> {
  ensureOnline();
  const r = await postJson<{ deviceId: string; secret: string; email: string }>("/api/auth/login", {
    email,
    password,
    label: navigator.userAgent.slice(0, 100),
  });
  const old = await getCreds();
  if (old.deviceId !== r.deviceId) {
    // Временное устройство без аккаунта удаляется на сервере (сервер не удалит устройство с аккаунтом).
    await api("/api/device", { method: "DELETE" }, old).catch(() => undefined);
  }
  await wipeLocal();
  await saveCreds({ deviceId: r.deviceId, secret: r.secret });
  await setMeta("registered", true);
  await syncNow();
  if (!(await db().settings.count())) await seedLocal(r.deviceId);
  await setMeta("seeded", true);
  const info: AccountInfo = { email: r.email, via: "token" };
  await setMeta("account", info);
  return info;
}

/** Выход: данные остаются в аккаунте на сервере, с этого устройства они удаляются. */
export async function logoutAccount(): Promise<void> {
  ensureOnline();
  await syncNow().catch(() => undefined);
  const pending = await db().outbox.count();
  if (pending > 0) throw new Error(`Не все изменения отправлены на сервер (${pending}). Проверьте интернет и попробуйте снова.`);
  await api("/api/auth/logout", { method: "POST" }).catch(() => undefined);
  await wipeLocal();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("ort:draft")) localStorage.removeItem(k);
  } catch {
    /* недоступно */
  }
  await saveCreds(generateCreds());
  await db().meta.clear();
  const c = await getCreds();
  await setMeta("device", c);
}

export async function changeAccountPassword(current: string, next: string) {
  ensureOnline();
  await api("/api/auth/password", { method: "POST", body: JSON.stringify({ current, next }) });
}

export async function changeAccountEmail(password: string, email: string): Promise<string> {
  ensureOnline();
  const r = await api<{ email: string }>("/api/auth/email", { method: "POST", body: JSON.stringify({ password, email }) });
  const cur = await getAccount();
  await setMeta("account", { email: r.email, via: cur?.via ?? "device" });
  return r.email;
}
