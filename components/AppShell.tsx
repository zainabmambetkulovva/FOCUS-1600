"use client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { BottomNav, SideNav } from "./BottomNav";
import { Intro } from "./Intro";
import { Logo } from "./Logo";
import { ToastProvider, useToast, cn } from "./ui";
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
      <Intro />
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
      {!hideNav && <SideNav />}
      <motion.main key={pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className={cn(hideNav ? "" : "pb-nav lg:pb-10 lg:pl-[250px]")}>
        <div className={cn("mx-auto", pathname?.startsWith("/lab") ? "max-w-5xl" : "max-w-lg lg:max-w-4xl")}>{children}</div>
      </motion.main>
      {!hideNav && <BottomNav />}
    </>
  );
}

/** Подложка под строкой состояния iPhone: при прокрутке контент не наезжает на время и значки. */
function StatusBarShade() {
  return <div aria-hidden className="fixed top-0 inset-x-0 z-[25] pointer-events-none bg-[var(--bg)]" style={{ height: "env(safe-area-inset-top)" }} />;
}

function Splash() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-8">
      <div className="logo-plate w-full max-w-[360px]">
        <Logo className="w-full h-auto" />
      </div>
    </div>
  );
}

function ThemeSync() {
  const settings = useSettings();
  const chosen = typeof localStorage !== "undefined" && localStorage.getItem("focus1600.theme.chosen") === "1";
  const theme = settings ? (chosen ? settings.theme : "light") : undefined;
  useEffect(() => {
    if (!theme) return;
    const apply = () => {
      const t = theme === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : theme;
      document.documentElement.dataset.theme = t;
      document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", t === "light" ? "#EEF0FF" : "#0E0B2E");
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
