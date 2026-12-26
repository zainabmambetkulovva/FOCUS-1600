/* FOCUS 1600 — Service Worker
 * - Кеширование интерфейса (app shell) для работы без интернета.
 * - Навигация: сеть → кеш → /offline.
 * - Статика Next (/_next/static): cache-first (файлы с хешем неизменяемы).
 * - API никогда не кешируется (данные — в IndexedDB).
 * - Web Push: показ уведомлений и открытие приложения по нажатию.
 */
const VERSION = "focus1600-v2.6.0";
const SHELL_CACHE = `${VERSION}-shell`;
const STATIC_CACHE = `${VERSION}-static`;

const SHELL_ROUTES = [
  "/",
  "/schedule",
  "/study",
  "/study/sat",
  "/study/cpp",
  "/study/vocab",
  "/study/english",
  "/study/turkish",
  "/study/chinese",
  "/study/math",
  "/study/lesson",
  "/study/exam",
  "/study/exams",
  "/study/errors",
  "/study/skills",
  "/study/settings",
  "/study/report",
  "/study/talk",
  "/study/math-tools",
  "/ort",
  "/ort/subject",
  "/ort/topic",
  "/ort/lesson",
  "/ort/test",
  "/ort/result",
  "/ort/route",
  "/ort/tests",
  "/ort/stats",
  "/ort/profile",
  "/stats",
  "/settings",
  "/focus",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/logo.webp",
  "/lori/lori-body.webp",
  "/lori/lori-arm-wave.webp",
  "/lori/lori-arm-down.webp",
  "/lori/logo-lori.webp",
  "/lori/logo-arm.webp",
  "/lori/logo-ring-left.webp",
  "/lori/logo-ring-right.webp",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const CPP_SLUGS = [
  "syntax", "variables", "io", "conditions", "loops", "functions", "arrays", "strings", "pointers", "oop", "stl", "templates",
  "algorithms", "data-structures", "memory", "raii", "modern-cpp", "concurrency", "systems", "patterns", "architecture",
  "optimization", "testing", "projects",
];

const ASSET_RE = /\/_next\/static\/[^"'\s)\\]+/g;

async function precache() {
  const shell = await caches.open(SHELL_CACHE);
  const stat = await caches.open(STATIC_CACHE);
  const routes = [...SHELL_ROUTES, ...CPP_SLUGS.map((s) => `/study/cpp/${s}`)];
  const assets = new Set();
  await Promise.all(
    routes.map(async (url) => {
      try {
        const res = await fetch(url, { cache: "no-store", credentials: "same-origin" });
        if (!res.ok) return;
        const type = res.headers.get("content-type") || "";
        if (type.includes("text/html")) {
          const text = await res.clone().text();
          for (const m of text.match(ASSET_RE) || []) assets.add(m.replace(/&amp;/g, "&"));
        }
        await shell.put(url, res);
      } catch (e) {
        /* офлайн при установке — пропускаем */
      }
    }),
  );
  await Promise.all(
    [...assets].map(async (a) => {
      try {
        if (await stat.match(a)) return;
        const r = await fetch(a);
        if (r.ok) await stat.put(a, r);
      } catch (e) {
        /* ignore */
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
  // Новая версия ждёт подтверждения пользователя (кнопка «Обновить»), кроме первой установки.
  if (!self.registration.active) self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Данные черт иероглифов (hanzi-writer, jsDelivr): после первой загрузки доступны офлайн.
  if (url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/npm/hanzi-writer-data")) {
    event.respondWith(
      caches.open(`${VERSION}-hanzi`).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // RSC-запросы клиентской навигации Next.js
  const isRsc = req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (req.mode === "navigate" || isRsc) {
    event.respondWith(
      (async () => {
        const cacheKey = isRsc ? req : url.pathname;
        try {
          const res = await fetch(req);
          if (res.ok && !isRsc) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put(url.pathname, copy));
          }
          return res;
        } catch (e) {
          if (isRsc) {
            // Без сети RSC-навигация невозможна — Next.js выполнит полную загрузку страницы из кеша.
            return Response.error();
          }
          const cached = (await caches.match(cacheKey, { ignoreSearch: true })) || (await caches.match("/offline"));
          return cached || new Response("Offline", { status: 503 });
        }
      })(),
    );
    return;
  }

  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(fetch(req).catch(() => caches.match(req)));
  }
});

/* ---------- Web Push ---------- */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: "FOCUS 1600", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "FOCUS 1600";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.tag || undefined,
    renotify: !!data.tag,
    silent: !!data.silent,
    data: { url: data.url || "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if (new URL(c.url).origin === self.location.origin) {
          await c.focus();
          if ("navigate" in c) {
            try {
              await c.navigate(target);
            } catch (e) {
              /* ignore */
            }
          }
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  // Браузер сменил подписку: приложение переподпишется при следующем открытии настроек.
  event.waitUntil(Promise.resolve());
});
