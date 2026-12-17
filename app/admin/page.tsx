"use client";
/**
 * Админ-панель FOCUS 1600. Вход — только владелец (email и пароль проверяются на сервере).
 * Токен сессии (12 часов) хранится только в этой вкладке (sessionStorage).
 * Интерфейс рассчитан на ноутбук: боковое меню и таблицы; на телефоне — вкладки сверху.
 */
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, ChevronLeft, LayoutDashboard, LogOut, ShieldCheck, Users } from "lucide-react";
import { Button, Field, cn } from "@/components/ui";
import { Notice } from "@/components/ort/common";
import { ADMIN_TOKEN_KEY, adminCall } from "@/components/admin/api";
import { OrtContent } from "@/components/admin/OrtContent";
import { Overview } from "@/components/admin/Overview";
import { Students } from "@/components/admin/Students";
import { Security } from "@/components/admin/Security";

type Tab = "overview" | "students" | "content" | "security";

const NAV: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: "overview", label: "Обзор", icon: <LayoutDashboard size={18} /> },
  { id: "students", label: "Ученики", icon: <Users size={18} /> },
  { id: "content", label: "Контент ОРТ", icon: <BookOpen size={18} /> },
  { id: "security", label: "Безопасность", icon: <ShieldCheck size={18} /> },
];

const TITLES: Record<Tab, string> = { overview: "Обзор", students: "Ученики", content: "Контент ОРТ", security: "Безопасность" };

export default function AdminPage() {
  const [token, setToken] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [tab, setTabState] = useState<Tab>("overview");
  const [studentId, setStudentId] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(location.search).get("tab");
    if (t && t in TITLES) setTabState(t as Tab);
    const s = sessionStorage.getItem(ADMIN_TOKEN_KEY);
    if (!s) return setChecking(false);
    adminCall("/api/admin", s, "GET", "?view=overview")
      .then(() => setToken(s), () => sessionStorage.removeItem(ADMIN_TOKEN_KEY))
      .finally(() => setChecking(false));
  }, []);

  const setTab = (t: Tab) => {
    setTabState(t);
    setStudentId(null);
    history.replaceState(null, "", t === "overview" ? "/admin" : `/admin?tab=${t}`);
  };
  const openStudent = (id: string) => {
    setTabState("students");
    setStudentId(id);
  };
  const logout = async () => {
    if (token) await adminCall("/api/ort/admin", token, "POST", "", { action: "logout" }).catch(() => undefined);
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken(null);
  };

  if (checking) return <div className="min-h-dvh" />;
  if (!token) return <Login onToken={setToken} />;

  return (
    <div className="min-h-dvh lg:flex">
      {/* Боковое меню (ноутбук) */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-[var(--line)] h-dvh sticky top-0 p-4">
        <Brand />
        <nav className="mt-6 grid gap-1">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setTab(n.id)}
              className={cn(
                "h-11 px-3 rounded-xl flex items-center gap-3 text-[15px] font-semibold transition-colors text-left",
                tab === n.id ? "bg-accent-soft text-accent" : "text-muted hover:bg-card hover:text-fg",
              )}
            >
              {n.icon}
              {n.label}
            </button>
          ))}
        </nav>
        <div className="mt-auto grid gap-1">
          <Link href="/" className="h-10 px-3 rounded-xl flex items-center gap-3 text-[14px] text-muted hover:bg-card">
            <ChevronLeft size={18} /> В приложение
          </Link>
          <button type="button" onClick={logout} className="h-10 px-3 rounded-xl flex items-center gap-3 text-[14px] text-danger hover:bg-danger/10 text-left">
            <LogOut size={18} /> Выйти из админ-панели
          </button>
        </div>
      </aside>

      {/* Верхняя панель (телефон и планшет) */}
      <header className="lg:hidden safe-top sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--line)]">
        <div className="px-4 pt-2 pb-2 flex items-center gap-2">
          <Link href="/" aria-label="В приложение" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0">
            <ChevronLeft size={18} />
          </Link>
          <div className="flex-1 min-w-0">
            <Brand compact />
          </div>
          <Button size="sm" variant="ghost" onClick={logout}>
            <LogOut size={16} /> Выйти
          </Button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto px-4 pb-2">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setTab(n.id)}
              className={cn("h-9 px-3 rounded-full text-[13px] font-semibold hairline shrink-0 flex items-center gap-1.5", tab === n.id ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}
            >
              {n.icon}
              {n.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-6xl px-4 lg:px-8 py-5 lg:py-8">
          <h1 className="hidden lg:block text-[28px] font-bold tracking-tight mb-6">{TITLES[tab]}</h1>
          {tab === "overview" && <Overview token={token} onOpenStudent={openStudent} onNavigate={setTab} />}
          {tab === "students" && <Students token={token} selected={studentId} onSelect={setStudentId} />}
          {tab === "content" && <OrtContent secret={token} />}
          {tab === "security" && <Security token={token} />}
        </div>
      </main>
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center text-white font-black text-[15px] shrink-0">F</div>
      <div className="min-w-0">
        <div className="text-[14px] font-bold leading-tight">FOCUS 1600</div>
        {!compact && <div className="text-[12px] text-muted leading-tight">Админ-панель</div>}
        {compact && <div className="text-[11px] text-muted leading-tight">Админ-панель</div>}
      </div>
    </div>
  );
}

function Login({ onToken }: { onToken: (t: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const login = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ort/admin?login=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !json.token) throw new Error(json.error ?? `Ошибка ${res.status}`);
      sessionStorage.setItem(ADMIN_TOKEN_KEY, json.token);
      onToken(json.token);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-dvh flex items-center justify-center p-4 safe-top">
      <form
        className="w-full max-w-sm rounded-[24px] bg-card hairline p-6 grid gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          void login();
        }}
      >
        <Brand />
        <p className="text-[14px] text-muted mt-4 mb-3">Вход только для администратора. Email и пароль проверяются на сервере.</p>
        <Field label="Email">
          <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </Field>
        <Field label="Пароль">
          <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        {error && <Notice tone="warn">{error}</Notice>}
        <Button type="submit" variant="primary" className="mt-2" disabled={busy || !email || !password}>
          {busy ? "Проверка…" : "Войти"}
        </Button>
        <Link href="/" className="text-center text-[13px] text-muted mt-3">
          Вернуться в приложение
        </Link>
      </form>
    </div>
  );
}
