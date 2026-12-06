"use client";
/** Регистрация Service Worker и уведомление об обновлении. */
let waiting: ServiceWorker | null = null;
const listeners = new Set<() => void>();

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production" && !location.search.includes("sw=1")) return;
  const run = async () => {
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const track = (w: ServiceWorker | null) => {
        if (!w) return;
        w.addEventListener("statechange", () => {
          if (w.state === "installed" && navigator.serviceWorker.controller) {
            waiting = w;
            listeners.forEach((l) => l());
          }
        });
      };
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting;
        listeners.forEach((l) => l());
      }
      reg.addEventListener("updatefound", () => track(reg.installing));
      // Проверяем обновления при возвращении в приложение.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => undefined);
      });
      let refreshing = false;
      const hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (refreshing || !hadController) return; // первая установка — без перезагрузки
        refreshing = true;
        location.reload();
      });
    } catch (e) {
      console.warn("SW registration failed", e);
    }
  };
  if (document.readyState === "complete") void run();
  else window.addEventListener("load", () => void run(), { once: true });
}

export function onSwUpdate(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function applySwUpdate() {
  waiting?.postMessage({ type: "SKIP_WAITING" });
}
