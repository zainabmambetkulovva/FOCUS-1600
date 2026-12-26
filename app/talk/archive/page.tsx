"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Mic, Pencil, Trash2 } from "lucide-react";
import { Lori } from "@/components/Lori";
import { Button, Card, cn } from "@/components/ui";
import { talkDelete, talkGet, talkStatus, type TalkMessageRow, type TalkSessionRow } from "@/lib/client/talk";

export default function ArchivePage() {
  const [rows, setRows] = useState<TalkSessionRow[] | null>(null);
  const [open, setOpen] = useState<{ id: string; title: string; messages: TalkMessageRow[] } | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => talkStatus().then((s) => setRows(s.sessions)).catch((e) => { setRows([]); setError(e instanceof Error ? e.message : "Не удалось загрузить архив"); }), []);
  useEffect(() => { void load(); }, [load]);

  const view = async (id: string) => {
    try { setOpen(await talkGet(id)); } catch (e) { setError(e instanceof Error ? e.message : "Ошибка"); }
  };
  const remove = async (id: string) => {
    try { await talkDelete(id); setConfirm(null); setOpen(null); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Ошибка"); }
  };

  return (
    <div className="pb-10">
      <header className="hero safe-top sticky top-0 z-30 px-4 pb-5 rounded-b-[36px] shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
        <div className="pt-4 flex items-center gap-3">
          <Link href="/talk" aria-label="Назад" className="h-11 w-11 rounded-[16px] bg-white/20 flex items-center justify-center"><ChevronLeft size={22} /></Link>
          <h1 className="text-[26px] font-extrabold tracking-tight flex-1">{open ? open.title : "Архив разговоров"}</h1>
        </div>
      </header>
      <div className="px-4 mt-4 grid gap-2.5">
        {error && <div role="alert" className="text-[13px] text-danger">{error}</div>}
        {!open && rows === null && <div className="text-[13px] text-muted">Загрузка…</div>}
        {!open && rows?.length === 0 && !error && (
          <Card className="p-6 text-center flex flex-col items-center gap-3"><Lori mood="happy" size={80} bodyOnly /><div className="text-[14px] text-muted">Пока здесь пусто. Поговори с Лори, и разговор сохранится в архив.</div></Card>
        )}
        {!open && rows?.map((r) => (
          <button key={r.id} type="button" onClick={() => view(r.id)} className="text-left">
            <Card className="p-4 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-bold truncate">{r.title}</div>
                <div className="text-[12px] text-muted">{new Date(r.updatedAt).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · {r.count} сообщ.</div>
              </div>
            </Card>
          </button>
        ))}
        {open && (
          <>
            <div className="flex flex-col gap-2.5">
              {open.messages.map((m) => (
                <div key={m.id} className={cn("max-w-[84%] px-4 py-3 text-[14.5px] leading-relaxed font-medium whitespace-pre-wrap", m.role === "user" ? "self-end bg-accent text-white rounded-[24px] rounded-br-[8px]" : "self-start bg-card hairline card rounded-[24px] rounded-bl-[8px]")}>
                  {m.content}
                  <div className={cn("mt-1 text-[11px] flex items-center gap-1", m.role === "user" ? "text-white/70" : "text-muted")}>{m.mode === "voice" ? <Mic size={11} /> : <Pencil size={11} />}{m.mode === "voice" ? "голос (текст записан)" : "текст"}</div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-3">
              <Button variant="secondary" onClick={() => setOpen(null)}>К списку</Button>
              {confirm === open.id ? <Button variant="danger" onClick={() => remove(open.id)}>Точно удалить</Button> : <Button variant="ghost" onClick={() => setConfirm(open.id)}><Trash2 size={16} /> Удалить разговор</Button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
