"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, useToast } from "@/components/ui";
import { Notice } from "@/components/ort/common";
import { adminCall } from "./api";
import { EmptyLine, Panel, ago, fmtDate } from "./kit";

interface Data {
  sessions: { id: string; createdAt: number; expiresAt: number; current: boolean }[];
  locks: { key: string; kind: string; failures: number; lockedUntil: number | null; windowStart: number }[];
}

const KIND: Record<string, string> = {
  "login-ip": "Вход ученика (IP)",
  "login-email": "Вход ученика (email)",
  "admin-ip": "Вход в админ-панель (IP)",
  "pw-device": "Смена пароля",
  "reg-ip": "Регистрации (IP)",
};

export function Security({ token }: { token: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const load = useCallback(() => adminCall<Data>("/api/admin", token, "GET", "?view=security").then(setD, (e: Error) => setError(e.message)), [token]);
  useEffect(() => {
    void load();
  }, [load]);
  const act = async (body: Record<string, unknown>, ok: string) => {
    try {
      await adminCall("/api/admin", token, "POST", "", body);
      toast({ text: ok, kind: "success" });
      void load();
    } catch (e) {
      toast({ text: (e as Error).message, kind: "error" });
    }
  };
  if (error) return <Notice tone="warn">{error}</Notice>;
  if (!d) return <EmptyLine>Загрузка…</EmptyLine>;
  const others = d.sessions.filter((s) => !s.current).length;
  return (
    <div className="grid lg:grid-cols-2 gap-4 items-start">
      <Panel
        title="Сессии админ-панели"
        action={others > 0 ? <Button size="sm" variant="danger" onClick={() => act({ action: "endOtherSessions" }, "Другие сессии завершены")}>Завершить другие</Button> : undefined}
      >
        <p className="text-[13px] text-muted mb-2">Каждый вход действует 12 часов. Если вы не узнаёте сессию — завершите её и смените пароль администратора.</p>
        <ul className="divide-y divide-[var(--line)]">
          {d.sessions.map((s) => (
            <li key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-[14px]">
              <div>
                <div className="font-semibold">{s.current ? "Эта вкладка" : "Другой вход"}</div>
                <div className="text-[12px] text-muted">Вход {fmtDate(s.createdAt, true)}</div>
              </div>
              <div className="text-[12px] text-faint text-right">до {fmtDate(s.expiresAt, true)}</div>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Ошибки входа и блокировки">
        <p className="text-[13px] text-muted mb-2">После нескольких неверных паролей вход блокируется на 15 минут. IP и email хранятся только в виде хеша.</p>
        {d.locks.length === 0 ? (
          <EmptyLine>Подозрительных попыток нет</EmptyLine>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {d.locks.map((l) => {
              const locked = !!l.lockedUntil && l.lockedUntil > Date.now();
              return (
                <li key={l.key} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold">{KIND[l.kind] ?? l.kind}</div>
                    <div className="text-[12px] text-muted">
                      {l.failures} ошиб. · {locked ? `заблокировано до ${fmtDate(l.lockedUntil, true)}` : ago(l.windowStart)}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => act({ action: "clearLock", key: l.key }, "Блокировка снята")}>Снять</Button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
