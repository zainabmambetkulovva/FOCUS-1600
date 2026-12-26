"use client";
/**
 * Разговор с Лори (ИИ). Переключатель сверху:
 *  ручка — Лори отвечает только письменно; микрофон — только устно (текст ответа не показывается).
 * Все разговоры сохраняются в архив на сервере (виден только владельцу аккаунта).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Archive, Mic, Pencil, Plus, Send, Square, Volume2 } from "lucide-react";
import { Lori, type LoriMood } from "@/components/Lori";
import { cn } from "@/components/ui";
import { useLang } from "@/components/ort/common";
import { speak, stopSpeaking, talkSend, talkStatus, talkTranscribe, unlockSpeech } from "@/lib/client/talk";

type Mode = "text" | "voice";
interface Bubble { id: string; role: "user" | "assistant"; text: string }
const MODE_KEY = "bilora.talk.mode";
const MAX_REC_MS = 45_000;

export default function TalkPage() {
  const lang = useLang();
  const ky = lang === "ky";
  const [mode, setMode] = useState<Mode>("text");
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const recRef = useRef<{ rec: MediaRecorder; chunks: Blob[]; timer: ReturnType<typeof setTimeout> } | null>(null);
  const lastReply = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const m = localStorage.getItem(MODE_KEY);
      if (m === "voice" || m === "text") setMode(m);
    } catch { /* ignore */ }
    talkStatus().then((s) => setConfigured(s.configured)).catch(() => setConfigured(null));
    // голоса браузера подгружаются асинхронно
    if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices();
    return () => stopSpeaking();
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [bubbles, busy]);

  const choose = (m: Mode) => {
    setMode(m);
    window.scrollTo(0, 0);
    lastReply.current = null;
    setError(null);
    setFallbackText(null);
    stopSpeaking();
    setSpeaking(false);
    try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ }
  };
  const fresh = () => {
    stopSpeaking();
    setSpeaking(false);
    setSessionId(undefined);
    setBubbles([]);
    lastReply.current = null;
    setFallbackText(null);
    setError(null);
  };

  /** Озвучить ответ. Если звук не пошёл — показываем текст и кнопку «Послушать». */
  const say = useCallback(async (text: string) => {
    lastReply.current = text;
    setFallbackText(null);
    const ok = await speak(text, () => setSpeaking(false));
    if (ok) setSpeaking(true);
    else if (lastReply.current === text) setFallbackText(text);
  }, []);

  const ask = useCallback(
    async (text: string, via: Mode) => {
      setBusy(true);
      setError(null);
      setFallbackText(null);
      if (via === "text") setBubbles((b) => [...b, { id: `u${Date.now()}`, role: "user", text }]);
      try {
        const r = await talkSend(text, via, sessionId);
        setSessionId(r.sessionId);
        if (via === "text") {
          setBubbles((b) => [...b, { id: `a${Date.now()}`, role: "assistant", text: r.reply }]);
        } else {
          await say(r.reply);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Не удалось получить ответ");
      } finally {
        setBusy(false);
      }
    },
    [sessionId, say],
  );

  const send = async () => {
    const t = draft.trim();
    if (!t || busy) return;
    setDraft("");
    await ask(t, "text");
  };

  const stopRec = () => {
    const r = recRef.current;
    if (!r) return;
    unlockSpeech();
    clearTimeout(r.timer);
    if (r.rec.state !== "inactive") r.rec.stop();
  };
  const startRec = async () => {
    if (busy || recording) return;
    stopSpeaking();
    unlockSpeech();
    setSpeaking(false);
    setError(null);
    setFallbackText(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        recRef.current = null;
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 800) return setError(ky ? "Үн өтө кыска. Кайра айтыңыз." : "Запись слишком короткая. Скажите ещё раз.");
        setBusy(true);
        try {
          const { text } = await talkTranscribe(blob);
          await ask(text, "voice");
        } catch (e) {
          setBusy(false);
          setError(e instanceof Error ? e.message : "Не удалось распознать речь");
        }
      };
      rec.start();
      recRef.current = { rec, chunks, timer: setTimeout(stopRec, MAX_REC_MS) };
      setRecording(true);
    } catch {
      setError("Нет доступа к микрофону. Разрешите его в настройках браузера или переключитесь на письменный режим (ручка).");
    }
  };

  const greeting = ky ? "Бүгүн эмне жөнүндө сүйлөшөбүз?" : "О чём поговорим сегодня?";
  const mood: LoriMood = recording ? "listen" : busy ? "think" : speaking ? "talk" : error ? "sad" : "happy";
  const status = recording ? (ky ? "Лори угуп жатат…" : "Лори слушает…") : busy ? (ky ? "Лори ойлонуп жатат…" : "Лори думает…") : speaking ? (ky ? "Лори айтып жатат…" : "Лори отвечает…") : ky ? "Микрофонду басыңыз" : "Нажмите на микрофон";
  const notReady = configured === false;
  const hint = useMemo(() => (ky ? "Кыргызча, орусча же түркчө сураңыз. Лори ошол тилде жооп берет." : "Спросите на кыргызском, русском или турецком. Лори ответит на том же языке."), [ky]);

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="hero safe-top sticky top-0 z-30 px-4 pb-5 rounded-b-[36px] shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
        <div className="pt-4 flex items-center justify-between gap-2">
          <h1 className="text-[26px] font-extrabold tracking-tight">{ky ? "Сүйлөшүү" : "Разговор"}</h1>
          <div className="inline-flex bg-white/20 rounded-full p-1 gap-1" role="group" aria-label="Режим ответа">
            <ModeBtn active={mode === "text"} onClick={() => choose("text")} label="Письменно"><Pencil size={19} /></ModeBtn>
            <ModeBtn active={mode === "voice"} onClick={() => choose("voice")} label="Голосом"><Mic size={19} /></ModeBtn>
          </div>
          <div className="flex gap-1.5">
            <button type="button" onClick={fresh} aria-label="Новый разговор" className="h-11 w-11 rounded-[16px] bg-white/20 flex items-center justify-center"><Plus size={20} /></button>
            <Link href="/talk/archive" aria-label="Архив разговоров" className="h-11 w-11 rounded-[16px] bg-white/20 flex items-center justify-center"><Archive size={20} /></Link>
          </div>
        </div>
      </header>

      {notReady && (
        <div className="mx-4 mt-4 rounded-[26px] bg-card hairline p-4 flex gap-3 items-center card">
          <Lori mood="sad" size={56} bodyOnly float={false} />
          <p className="text-[13px] text-muted leading-relaxed">ИИ-собеседник ещё не подключён: владельцу нужно добавить ключ <b>GROQ_API_KEY</b> в настройках сервера (Vercel → Environment Variables). Архив и остальные разделы работают как обычно.</p>
        </div>
      )}

      {mode === "text" ? (
        <>
          <div className="flex-1 px-4 pt-4 pb-3 flex flex-col gap-2.5 overflow-y-auto">
            <div className="flex items-center gap-2 text-[12px] text-muted"><Lori mood={mood} size={38} bodyOnly float={false} />{ky ? "Лори жазуу жүзүндө жооп берет" : "Лори отвечает письменно"}</div>
            <Bubble role="assistant" text={greeting} />
            {bubbles.map((b) => <Bubble key={b.id} role={b.role} text={b.text} />)}
            {busy && <div className="self-start text-[13px] text-muted px-2">{status}</div>}
            {error && <div role="alert" className="text-[13px] text-danger px-2">{error}</div>}
            <div ref={endRef} className="scroll-mb-40" />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="sticky bottom-[84px] lg:bottom-0 px-4 pb-3 pt-2 flex gap-2 bg-[var(--bg)]">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} className="field !rounded-full flex-1" placeholder={ky ? "Суроо жазыңыз…" : "Напишите вопрос…"} maxLength={2000} disabled={notReady} aria-label="Сообщение" />
            <button type="submit" disabled={!draft.trim() || busy || notReady} aria-label="Отправить" className="h-[50px] w-[50px] rounded-full bg-accent text-white flex items-center justify-center disabled:opacity-40 shrink-0"><Send size={20} /></button>
          </form>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center gap-5 px-6 text-center pb-28 lg:pb-10">
          <div className="relative h-[250px] w-[250px] flex items-center justify-center">
            <div className={cn("absolute inset-0 rounded-full bg-accent/10", (recording || speaking) && "animate-pulse")} />
            <div className="absolute inset-9 rounded-full bg-accent/15" />
            <Lori mood={mood} size={118} />
          </div>
          <div className="text-[20px] font-extrabold" aria-live="polite">{status}</div>
          <p className="text-[13px] text-muted max-w-[300px] leading-relaxed">{hint}</p>
          {fallbackText && (
            <div className="max-w-[340px] rounded-[26px] bg-card hairline card p-4 text-[14px] text-left leading-relaxed">
              <div className="text-[12px] text-muted mb-1">{ky ? "Үн чыккан жок. «Угуу» баскычын басыңыз же окуңуз:" : "Звук не включился. Нажмите «Послушать» или прочитайте:"}</div>
              {fallbackText}
            </div>
          )}
          {lastReply.current && !recording && !busy && !speaking && (
            <button type="button" onClick={() => void say(lastReply.current!)} className="h-11 px-5 rounded-full bg-accent-soft text-accent text-[14px] font-bold inline-flex items-center gap-2">
              <Volume2 size={18} /> {fallbackText ? (ky ? "Угуу" : "Послушать") : ky ? "Кайра угуу" : "Повторить ответ"}
            </button>
          )}
          {error && <div role="alert" className="text-[13px] text-danger max-w-[320px]">{error}</div>}
          <button
            type="button"
            onClick={recording ? stopRec : speaking ? () => { stopSpeaking(); setSpeaking(false); } : startRec}
            disabled={busy || notReady}
            aria-label={recording ? "Остановить запись" : speaking ? "Остановить Лори" : "Говорить"}
            className={cn("h-[84px] w-[84px] rounded-full text-white flex items-center justify-center shadow-[0_12px_30px_-8px_rgba(79,70,255,0.8)] transition-transform active:scale-95 disabled:opacity-40", recording ? "bg-danger" : "bg-accent")}
          >
            {recording || speaking ? <Square size={30} fill="currentColor" /> : <Mic size={36} />}
          </button>
        </div>
      )}
    </div>
  );
}

function ModeBtn({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} aria-label={label} title={label} className={cn("h-10 w-[52px] rounded-full flex items-center justify-center transition-colors", active ? "bg-white text-[#4F46FF]" : "text-white")}>
      {children}
    </button>
  );
}

function Bubble({ role, text }: { role: "user" | "assistant"; text: string }) {
  return (
    <div className={cn("max-w-[82%] px-4 py-3 text-[14.5px] leading-relaxed font-medium whitespace-pre-wrap", role === "user" ? "self-end bg-accent text-white rounded-[24px] rounded-br-[8px]" : "self-start bg-card hairline card rounded-[24px] rounded-bl-[8px]")}>{text}</div>
  );
}
