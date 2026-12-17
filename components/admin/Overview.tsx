"use client";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ort/common";
import { adminCall } from "./api";
import { EmptyLine, Panel, Stat, ago, fmtMinutes, scoreColor } from "./kit";

interface Data {
  totals: { accounts: number; devices: number; active1: number; active7: number; new7: number; blocked: number; ortFinished: number; ortAvgPct: number | null; minutes7: number };
  recentAccounts: { id: string; email: string; createdAt: number; name: string }[];
  recentAttempts: { id: string; title: string; scorePct: number | null; correct: number; total: number; finishedAt: number | null; accountId: string | null; name: string }[];
}

export function Overview({ token, onOpenStudent, onNavigate }: { token: string; onOpenStudent: (id: string) => void; onNavigate: (t: "students") => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    adminCall<Data>("/api/admin", token, "GET", "?view=overview").then(setD, (e: Error) => setError(e.message));
  }, [token]);
  if (error) return <Notice tone="warn">{error}</Notice>;
  if (!d) return <EmptyLine>Загрузка…</EmptyLine>;
  const t = d.totals;
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Ученики" value={t.accounts} hint={`+${t.new7} за 7 дней${t.blocked ? ` · ${t.blocked} заблок.` : ""}`} />
        <Stat label="Активны сегодня" value={t.active1} hint={`${t.active7} за 7 дней`} />
        <Stat label="Учёба за 7 дней" value={fmtMinutes(t.minutes7)} hint="все ученики" />
        <Stat label="Тесты ОРТ" value={t.ortFinished} hint={t.ortAvgPct == null ? "ещё нет результатов" : `средний результат ${t.ortAvgPct}%`} accent={t.ortAvgPct == null ? undefined : scoreColor(t.ortAvgPct)} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Panel title="Новые ученики" action={<button type="button" className="text-[13px] text-accent font-semibold" onClick={() => onNavigate("students")}>Все ученики</button>}>
          {d.recentAccounts.length === 0 ? (
            <EmptyLine>Пока никто не зарегистрировался</EmptyLine>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {d.recentAccounts.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => onOpenStudent(a.id)} className="w-full py-2.5 flex items-center gap-3 text-left hover:opacity-80">
                    <Avatar name={a.name || a.email} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold truncate">{a.name || "Без имени"}</div>
                      <div className="text-[12px] text-muted truncate">{a.email}</div>
                    </div>
                    <div className="text-[12px] text-faint shrink-0">{ago(a.createdAt)}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Последние результаты ОРТ">
          {d.recentAttempts.length === 0 ? (
            <EmptyLine>Ещё никто не завершил тест</EmptyLine>
          ) : (
            <ul className="divide-y divide-[var(--line)]">
              {d.recentAttempts.map((x) => (
                <li key={x.id}>
                  <button type="button" disabled={!x.accountId} onClick={() => x.accountId && onOpenStudent(x.accountId)} className="w-full py-2.5 flex items-center gap-3 text-left hover:opacity-80">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold truncate">{x.name}</div>
                      <div className="text-[12px] text-muted truncate">{x.title}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[15px] font-bold" style={{ color: scoreColor(x.scorePct) }}>{x.scorePct ?? "—"}%</div>
                      <div className="text-[11px] text-faint">{x.correct}/{x.total} · {ago(x.finishedAt)}</div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const letters = name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
  return (
    <span className="rounded-full bg-accent-soft text-accent font-bold flex items-center justify-center shrink-0" style={{ width: size, height: size, fontSize: size * 0.36 }}>
      {letters}
    </span>
  );
}
