"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { cn } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { getProfile, loadCatalog, type OrtCatalog } from "@/lib/client/ort";
import { STATUS_LABEL, type MasteryStatus } from "@/lib/ort/mastery";
import type { StudentProfile, TopicMasteryRecord } from "@/lib/types";
import type { UiLang } from "@/lib/ort/types";
import { getAccount } from "@/lib/client/auth";
import { ADMIN_EMAIL_SHA256 } from "@/lib/admin-id";

export function useCatalog() {
  const [state, setState] = useState<{ catalog: OrtCatalog | null; offline: boolean; loading: boolean }>({ catalog: null, offline: false, loading: true });
  useEffect(() => {
    let alive = true;
    loadCatalog().then((r) => alive && setState({ ...r, loading: false }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

export function useProfile(): StudentProfile | undefined {
  return useLiveQuery(async () => {
    await db().studentProfile.count(); // подписка на таблицу
    return getProfile();
  }, []);
}

export function useLang(): UiLang {
  return useProfile()?.uiLang ?? "ru";
}

export function useMastery(): Map<string, TopicMasteryRecord> | undefined {
  return useLiveQuery(async () => new Map(live(await db().topicMastery.toArray()).map((m) => [m.topicId, m])), []);
}

const STATUS_COLOR: Record<MasteryStatus, string> = { untested: "var(--faint, #8A8FA3)", weak: "#F87171", developing: "#F59E0B", mastered: "#10B981" };

export function MasteryBar({ m, lang, className }: { m: TopicMasteryRecord | undefined; lang: UiLang; className?: string }) {
  const status = (m?.status ?? "untested") as MasteryStatus;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 flex-1 rounded-full bg-card-2 overflow-hidden">
        {m && status !== "untested" && <div className="h-full rounded-full" style={{ width: `${m.mastery}%`, background: STATUS_COLOR[status] }} />}
      </div>
      <span className="text-[11px] font-semibold tabular-nums shrink-0" style={{ color: STATUS_COLOR[status] }}>
        {status === "untested" ? STATUS_LABEL.untested[lang] : `${m!.mastery} · ${STATUS_LABEL[status][lang]}`}
      </span>
    </div>
  );
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" }) {
  return <div className={cn("rounded-2xl px-4 py-3 text-[13px] leading-snug", tone === "warn" ? "bg-[#F59E0B]/12 text-[#F59E0B]" : "bg-accent-soft text-accent")}>{children}</div>;
}

export function fmtDuration(sec: number, lang: UiLang) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m} ${lang === "ky" ? "мүн" : "мин"} ${s} ${lang === "ky" ? "сек" : "с"}`;
}

export function fmtClock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(ss).padStart(2, "0")}`;
}

/** Владелец (администратор) — по SHA-256 email аккаунта. Только для показа ссылки: права проверяет сервер. */
export function useIsOwner(): boolean {
  const account = useLiveQuery(async () => (await getAccount()) ?? null, []);
  const [owner, setOwner] = useState(false);
  useEffect(() => {
    if (!account?.email || !crypto?.subtle) {
      setOwner(false);
      return;
    }
    void crypto.subtle.digest("SHA-256", new TextEncoder().encode(account.email.toLowerCase())).then((buf) => {
      const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
      setOwner(hex === ADMIN_EMAIL_SHA256);
    });
  }, [account?.email]);
  return owner;
}
