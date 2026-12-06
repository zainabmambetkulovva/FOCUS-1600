"use client";
import { api } from "./sync";

export interface ServerStatus {
  database: boolean;
  vapidConfigured: boolean;
  vapidPublicKey: string | null;
  cronSecretConfigured: boolean;
  schedulerLastRunAt: number | null;
  schedulerActive: boolean;
  schedulerLastError: string | null;
  subscriptions: number;
  lastNotificationAt: number | null;
  serverTime: number;
}

export function pushSupport() {
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  return {
    isIOS,
    standalone,
    supported,
    // В iOS Web Push работает только в PWA, добавленном на экран «Домой» (iOS 16.4+).
    needsInstall: isIOS && !standalone,
    permission: "Notification" in window ? Notification.permission : ("unsupported" as const),
  };
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function getServerStatus() {
  return api<ServerStatus>("/api/status");
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** Вызывать только по нажатию пользователя (требование iOS Safari). */
export async function enablePush(vapidPublicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Разрешение на уведомления не выдано. Его можно включить в Настройки iOS → Уведомления → FOCUS.");
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  const key = urlBase64ToUint8Array(vapidPublicKey);
  if (sub) {
    // Если сервер сменил VAPID-ключ — переподписываемся.
    const existing = sub.options.applicationServerKey;
    const same = existing && new Uint8Array(existing).every((b, i) => b === key[i]);
    if (!same) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });
  await api("/api/push/subscribe", { method: "POST", body: JSON.stringify(sub.toJSON()) });
  return sub;
}

export async function disablePush() {
  const sub = await currentSubscription();
  await api("/api/push/subscribe", { method: "DELETE", body: JSON.stringify({ endpoint: sub?.endpoint }) }).catch(() => undefined);
  await sub?.unsubscribe();
}

export async function sendTestPush() {
  return api<{ ok: boolean; delivered: number }>("/api/push/test", { method: "POST" });
}
