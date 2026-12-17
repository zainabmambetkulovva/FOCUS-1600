"use client";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export function fmtDate(t: number | null | undefined, withTime = false) {
  if (!t) return "—";
  return new Date(t).toLocaleString("ru-RU", { day: "numeric", month: "short", year: "numeric", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) });
}

export function ago(t: number | null | undefined) {
  if (!t) return "—";
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 2) return "только что";
  if (m < 60) return `${m} мин назад`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ч назад`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} дн назад`;
  return fmtDate(t);
}

export function fmtMinutes(m: number) {
  if (m < 60) return `${m} мин`;
  const h = Math.floor(m / 60);
  return `${h} ч ${m % 60 ? `${m % 60} мин` : ""}`.trim();
}

export function Stat({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: string; accent?: string }) {
  return (
    <div className="rounded-[18px] bg-card hairline p-4 min-w-0">
      <div className="text-[12px] text-muted font-semibold uppercase tracking-[0.06em] truncate">{label}</div>
      <div className="text-[26px] font-bold mt-1 leading-none" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      {hint && <div className="text-[12px] text-faint mt-1.5 truncate">{hint}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[20px] bg-card hairline min-w-0", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-2">
          {title && <h2 className="text-[15px] font-bold">{title}</h2>}
          {action}
        </div>
      )}
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

export function scoreColor(p: number | null | undefined) {
  if (p == null) return "var(--muted)";
  return p >= 75 ? "#10B981" : p >= 50 ? "#F59E0B" : "#EF4444";
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <div className="text-[14px] text-muted py-6 text-center">{children}</div>;
}
