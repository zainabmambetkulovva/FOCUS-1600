"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Pause, Play, RotateCcw, Square, X } from "lucide-react";
import { Button, Card, Field, ProgressRing, SectionTitle, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { activeSession, cancelSession, finishSession, pauseSession, resumeSession, sessionElapsedMs, startSession } from "@/lib/client/actions";
import { useNow, useSettings } from "@/lib/client/hooks";
import { formatDuration, formatMinutesHuman, formatDateShort, MIN_MS } from "@/lib/time";
import { chime, unlockAudio } from "@/lib/client/sound";

const PRESETS = [15, 25, 45, 60];
const SUBJECTS = [
  { value: "sat_math", label: "SAT Math" },
  { value: "sat_rw", label: "SAT R&W" },
  { value: "sat_vocab", label: "Vocabulary" },
  { value: "cpp", label: "C++" },
  { value: "english", label: "Английский" },
  { value: "homework", label: "Домашка" },
  { value: "other", label: "Другое" },
];

/** Полноэкранный режим концентрации. Таймер — по timestamp'ам и хранится в IndexedDB, поэтому переживает закрытие приложения. */
export default function FocusPage() {
  const now = useNow(250);
  const session = useLiveQuery(() => activeSession(), []);
  const settings = useSettings();
  const toast = useToast();
  const finishing = useRef<string | null>(null);

  const elapsed = session && now !== null ? sessionElapsedMs(session, now) : 0;
  const planned = session?.plannedMinutes ? session.plannedMinutes * MIN_MS : null;
  const remaining = planned !== null ? planned - elapsed : null;

  // Автозавершение по окончании (в т.ч. если приложение было закрыто — время ограничивается плановым).
  useEffect(() => {
    if (!session || session.status !== "running" || remaining === null || remaining > 0) return;
    if (finishing.current === session.id) return;
    finishing.current = session.id;
    void finishSession(session.id, { capAtPlanned: true, markTaskDone: session.mode === "task" }).then(() => {
      if (settings?.soundEnabled !== false) chime();
      if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
      toast({ text: `Сессия «${session.title}» завершена!`, kind: "success" });
    });
  }, [session, remaining, settings?.soundEnabled, toast]);

  return (
    <div className="min-h-dvh flex flex-col safe-top safe-bottom px-5 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <motion.div
          className="absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px]"
          style={{ background: "radial-gradient(circle, #8B5CF6 0%, #6366F1 60%, transparent 70%)" }}
          animate={{ opacity: session?.status === "running" ? [0.25, 0.4, 0.25] : 0.12, scale: session?.status === "running" ? [1, 1.08, 1] : 1 }}
          transition={{ duration: 6, repeat: Infinity }}
        />
      </div>
      <div className="relative flex items-center justify-between pt-2">
        <Link href="/" className="h-10 w-10 rounded-full bg-card hairline flex items-center justify-center" aria-label="Закрыть">
          <X size={18} />
        </Link>
        <div className="text-[13px] font-semibold tracking-[0.25em] text-muted">FOCUS</div>
        <div className="w-10" />
      </div>

      {session ? (
        <div className="relative flex-1 flex flex-col items-center justify-center">
          <div className="text-[15px] text-muted mb-1">{session.status === "paused" ? "Пауза" : "Концентрация"}</div>
          <div className="text-[22px] font-bold text-center mb-8 px-4">{session.title}</div>
          <ProgressRing value={planned ? elapsed / planned : 0} size={290} stroke={14}>
            <div className="text-[64px] font-bold tabular tracking-tight leading-none">
              {remaining !== null ? formatDuration(Math.max(0, remaining)) : formatDuration(elapsed)}
            </div>
            <div className="text-[13px] text-muted mt-2">{remaining !== null ? `из ${session.plannedMinutes} мин` : "прошло"}</div>
          </ProgressRing>
          <div className="flex items-center gap-5 mt-10">
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => cancelSession(session.id)} aria-label="Отменить" className="h-14 w-14 rounded-full bg-card hairline flex items-center justify-center text-muted">
              <RotateCcw size={20} />
            </motion.button>
            {session.status === "running" ? (
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => pauseSession(session.id)} aria-label="Пауза" className="h-20 w-20 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white flex items-center justify-center glow">
                <Pause size={30} fill="currentColor" />
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  unlockAudio();
                  void resumeSession(session.id);
                }}
                aria-label="Продолжить"
                className="h-20 w-20 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] text-white flex items-center justify-center glow"
              >
                <Play size={30} fill="currentColor" className="ml-1" />
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={async () => {
                await finishSession(session.id, { markTaskDone: session.mode === "task" });
                toast({ text: `Сохранено: ${formatMinutesHuman(elapsed / MIN_MS)}`, kind: "success" });
              }}
              aria-label="Завершить"
              className="h-14 w-14 rounded-full bg-card hairline flex items-center justify-center text-success"
            >
              {session.mode === "task" ? <Check size={22} /> : <Square size={18} />}
            </motion.button>
          </div>
          <p className="text-[12px] text-faint text-center mt-8 max-w-[300px]">
            Таймер продолжит идти, даже если закрыть приложение. Совет: включите режим «Фокусирование» в iOS — PWA не может блокировать другие приложения.
          </p>
        </div>
      ) : (
        <Setup />
      )}
    </div>
  );
}

function Setup() {
  const [minutes, setMinutes] = useState(25);
  const [custom, setCustom] = useState("");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("sat_math");
  const history = useLiveQuery(async () => live(await db().studySession.where("status").equals("completed").toArray()).filter((s) => s.mode !== "manual").sort((a, b) => b.startedAt - a.startedAt).slice(0, 12), []);
  const mins = custom ? Math.max(1, Math.min(240, Number(custom) || 0)) : minutes;
  return (
    <div className="relative flex-1 flex flex-col pt-6">
      <div className="text-[30px] font-bold tracking-tight">Режим концентрации</div>
      <div className="text-muted text-[15px] mt-1">Выберите длительность и занятие</div>
      <div className="grid grid-cols-4 gap-2 mt-6">
        {PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => {
              setMinutes(p);
              setCustom("");
            }}
            className={cn("h-16 rounded-2xl font-bold text-[20px] tabular hairline", !custom && minutes === p ? "bg-accent text-white border-transparent" : "bg-card")}
          >
            {p}
            <span className="block text-[10px] font-semibold opacity-70">мин</span>
          </button>
        ))}
      </div>
      <div className="mt-4">
        <Field label="Своя длительность (мин)">
          <input inputMode="numeric" className="field tabular" placeholder="например, 90" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
        <Field label="Занятие">
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Что именно изучаю" />
        </Field>
        <div className="flex flex-wrap gap-2 mb-5">
          {SUBJECTS.map((s) => (
            <button key={s.value} onClick={() => setSubject(s.value)} className={cn("h-9 px-3.5 rounded-full text-[13px] font-semibold hairline", subject === s.value ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
              {s.label}
            </button>
          ))}
        </div>
      </div>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={() => {
          unlockAudio();
          void startSession({ title: title.trim() || SUBJECTS.find((s) => s.value === subject)!.label, subject, mode: "focus", plannedMinutes: mins });
        }}
      >
        <Play size={20} fill="currentColor" /> Начать {mins} мин
      </Button>

      {!!history?.length && (
        <>
          <SectionTitle>Завершённые сессии</SectionTitle>
          <Card className="divide-y divide-[var(--line)] mb-6">
            {history.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{s.title}</div>
                  <div className="text-[12px] text-muted">{formatDateShort(s.date)}</div>
                </div>
                <div className="font-semibold tabular text-[14px]">{formatMinutesHuman(s.accumulatedMs / MIN_MS)}</div>
              </div>
            ))}
          </Card>
        </>
      )}
    </div>
  );
}
