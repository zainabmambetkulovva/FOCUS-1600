"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { BottomNav } from "./BottomNav";
import { ToastProvider, useToast } from "./ui";
import { bootstrap } from "@/lib/client/bootstrap";
import { useSettings } from "@/lib/client/hooks";
import { registerServiceWorker, onSwUpdate, applySwUpdate } from "@/lib/client/sw";
import { useLiveQuery } from "dexie-react-hooks";
import { AuthScreen } from "./Registration";
import { useProfile } from "./ort/common";
import { getAccount, refreshAccount } from "@/lib/client/auth";

/**
 * Клиентская оболочка. Сервер отдаёт одинаковую заставку, а данные (IndexedDB)
 * появляются только после монтирования — поэтому расхождений при гидратации нет.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <Shell>{children}</Shell>
    </ToastProvider>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pathname = usePathname();
  const toast = useToast();

  useEffect(() => {
    bootstrap()
      .then(() => setReady(true))
      .catch((e) => {
        console.error(e);
        setError(e instanceof Error ? e.message : "Не удалось открыть локальное хранилище");
      });
    registerServiceWorker();
    return onSwUpdate(() =>
      toast({ text: "Доступна новая версия", kind: "info", action: { label: "Обновить", run: applySwUpdate } }),
    );
  }, [toast]);

  if (error) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-8 text-center">
        <div className="text-[20px] font-bold mb-2">Хранилище недоступно</div>
        <p className="text-muted text-[15px]">{error}. Отключите приватный режим Safari или освободите место на устройстве.</p>
      </div>
    );
  }

  if (!ready) return <Splash />;
  return <Ready pathname={pathname}>{children}</Ready>;
}

function Ready({ children, pathname }: { children: ReactNode; pathname: string | null }) {
  const profile = useProfile();
  const account = useLiveQuery(async () => (await getAccount()) ?? null, []);
  useEffect(() => {
    void refreshAccount();
  }, []);
  if (profile === undefined || account === undefined) return <Splash />;
  // Админ-панель — отдельный интерфейс на всю ширину экрана, со своим входом и без нижнего меню.
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/ort/admin")) {
    return (
      <>
        <ThemeSync />
        <StatusBarShade />
        {children}
      </>
    );
  }
  // Вход обязателен.
  if (!account) {
    return (
      <>
        <ThemeSync />
        <StatusBarShade />
        <AuthScreen profile={profile} />
      </>
    );
  }

  // Полноэкранные режимы: фокус-таймер и прохождение теста ОРТ (у теста своя нижняя панель).
  const hideNav = pathname?.startsWith("/focus") || pathname?.startsWith("/ort/test");
  return (
    <>
      <ThemeSync />
      <StatusBarShade />
      <motion.main key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className={hideNav ? "" : "pb-nav"}>
        <div className={pathname?.startsWith("/lab") ? "mx-auto max-w-5xl" : "mx-auto max-w-lg"}>{children}</div>
      </motion.main>
      {!hideNav && <BottomNav />}
    </>
  );
}

/** Подложка под строкой состояния iPhone: при прокрутке контент не наезжает на время и значки. */
function StatusBarShade() {
  return <div aria-hidden className="fixed top-0 inset-x-0 z-50 pointer-events-none bg-[var(--bg)]" style={{ height: "env(safe-area-inset-top)" }} />;
}

function Splash() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4">
      <div className="h-16 w-16 rounded-[20px] bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center text-white font-black text-[22px] glow">F</div>
      <div className="text-[13px] tracking-[0.3em] text-muted font-semibold">FOCUS 1600</div>
    </div>
  );
}

function ThemeSync() {
  const settings = useSettings();
  const theme = settings?.theme;
  useEffect(() => {
    if (!theme) return;
    const apply = () => {
      const t = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", t === "light" ? "#F4F4F8" : "#08090D");
    };
    apply();
    try {
      localStorage.setItem("focus1600.theme", theme);
    } catch {
      /* ignore */
    }
    if (theme === "system") {
      const mq = matchMedia("(prefers-color-scheme: light)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [theme]);
  return null;
}
