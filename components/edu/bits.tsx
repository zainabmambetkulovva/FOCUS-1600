"use client";
/** Мелкие учебные элементы: озвучка, контуры тонов, математическая клавиатура, иероглифы, запись речи. */
import { useEffect, useRef, useState } from "react";
import { Mic, PenLine, Play, RotateCcw, Square, Volume2, VolumeX } from "lucide-react";
import { Button, cn } from "@/components/ui";
import { hasVoice, listen, recognitionSupported, speak, type Listener } from "@/lib/client/speech";
import { TONE_CONTOURS } from "@/lib/edu/pinyin";
import type { Lang } from "@/lib/edu/types";

const LANG_RU: Record<Lang, string> = { en: "английский", tr: "турецкий", zh: "китайский" };

export function useVoice(lang: Lang | undefined) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    if (!lang) return;
    hasVoice(lang).then((v) => alive && setOk(v));
    return () => {
      alive = false;
    };
  }, [lang]);
  return ok;
}

export function SpeakButton({ text, lang, rate = 0.9, size = "sm", label, className }: { text: string; lang: Lang; rate?: number; size?: "sm" | "md"; label?: string; className?: string }) {
  const ok = useVoice(lang);
  const [note, setNote] = useState<string | null>(null);
  return (
    <span className={cn("inline-flex flex-col", className)}>
      <button
        type="button"
        aria-label={`Озвучить: ${text}`}
        onClick={async () => {
          const r = await speak(text, lang, rate);
          if (!r) setNote(`На устройстве нет голоса (${LANG_RU[lang]}).`);
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-accent-soft text-accent font-semibold active:scale-95 transition-transform",
          size === "sm" ? "h-8 px-3 text-[12px]" : "h-10 px-4 text-[14px]",
          ok === false && "opacity-50",
        )}
      >
        {ok === false ? <VolumeX size={15} /> : <Volume2 size={15} />}
        {label ?? "Слушать"}
      </button>
      {note && <span className="text-[11px] text-faint mt-1">{note}</span>}
    </span>
  );
}

/** Контур тона по шкале Чао. */
export function ToneContour({ tone, size = 56 }: { tone: number; size?: number }) {
  const c = TONE_CONTOURS[tone] ?? TONE_CONTOURS[5];
  const y = (v: number) => size - 6 - ((v - 1) / 4) * (size - 12);
  const pts = c.points.map((v, i) => `${6 + (i * (size - 12)) / 2},${y(v)}`).join(" ");
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={c.name}>
      {[1, 2, 3, 4, 5].map((v) => (
        <line key={v} x1={4} x2={size - 4} y1={y(v)} y2={y(v)} stroke="var(--line-strong)" strokeWidth={1} />
      ))}
      <polyline points={pts} fill="none" stroke={c.color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const MATH_KEYS = ["√", "π", "^", "/", "(", ")", "x", "y", "-", "+", "·", ";", "≤", "≥", "|", ","];

/** Клавиатура символов для ответа в математике. */
export function MathKeys({ onKey }: { onKey: (k: string) => void }) {
  return (
    <div className="grid grid-cols-8 gap-1.5 mt-2">
      {MATH_KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => onKey(k === "·" ? "*" : k)}
          className="h-9 rounded-xl bg-card-2 hairline text-[15px] font-semibold active:bg-accent-soft"
        >
          {k}
        </button>
      ))}
    </div>
  );
}

/**
 * Иероглиф: анимация порядка черт и тренировка (hanzi-writer, данные черт загружаются из CDN jsDelivr).
 * Без интернета — запасной режим: крупный иероглиф для обводки в тетради.
 */
export function HanziBox({ char, size = 200 }: { char: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const writerRef = useRef<{ animateCharacter: () => void; quiz: (o?: object) => void; hideCharacter: () => void; showCharacter: () => void } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "offline">("loading");
  const [quizMsg, setQuizMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    setState("loading");
    import("hanzi-writer")
      .then(({ default: HanziWriter }) => {
        if (!alive || !el) return;
        const w = HanziWriter.create(el, char, {
          width: size,
          height: size,
          padding: 8,
          showOutline: true,
          strokeColor: "#8B5CF6",
          radicalColor: "#F59E0B",
          outlineColor: "rgba(148,151,165,0.35)",
          drawingColor: "#22D3EE",
          strokeAnimationSpeed: 1,
          delayBetweenStrokes: 250,
          onLoadCharDataSuccess: () => alive && setState("ready"),
          onLoadCharDataError: () => alive && setState("offline"),
        });
        writerRef.current = w as unknown as typeof writerRef.current;
      })
      .catch(() => alive && setState("offline"));
    return () => {
      alive = false;
      writerRef.current = null;
      if (el) el.innerHTML = "";
    };
  }, [char, size]);

  return (
    <div className="flex flex-col items-center">
      <div className="relative rounded-2xl bg-card-2 hairline" style={{ width: size, height: size }}>
        <svg className="absolute inset-0 pointer-events-none" width={size} height={size}>
          <line x1="0" y1="0" x2={size} y2={size} stroke="var(--line-strong)" strokeDasharray="4 4" />
          <line x1={size} y1="0" x2="0" y2={size} stroke="var(--line-strong)" strokeDasharray="4 4" />
          <line x1={size / 2} y1="0" x2={size / 2} y2={size} stroke="var(--line-strong)" strokeDasharray="4 4" />
          <line x1="0" y1={size / 2} x2={size} y2={size / 2} stroke="var(--line-strong)" strokeDasharray="4 4" />
        </svg>
        <div ref={ref} className="relative" />
        {state !== "ready" && (
          <div className="absolute inset-0 flex items-center justify-center text-[120px] leading-none text-muted/40 select-none" style={{ fontSize: size * 0.7 }}>
            {char}
          </div>
        )}
      </div>
      {state === "offline" && <div className="text-[12px] text-faint mt-2 text-center max-w-[260px]">Анимация черт недоступна без интернета. Обведите иероглиф в тетради по образцу.</div>}
      {state === "ready" && (
        <div className="flex gap-2 mt-3">
          <Button size="sm" onClick={() => writerRef.current?.animateCharacter()}>
            <Play size={14} /> Порядок черт
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setQuizMsg("Пишите черты по порядку пальцем");
              writerRef.current?.quiz({
                onComplete: (d: { totalMistakes: number }) => setQuizMsg(d.totalMistakes === 0 ? "Без ошибок!" : `Готово. Неточных черт: ${d.totalMistakes}`),
              });
            }}
          >
            <PenLine size={14} /> Написать
          </Button>
          <Button size="sm" ariaLabel="Сначала" onClick={() => writerRef.current?.showCharacter()}>
            <RotateCcw size={14} />
          </Button>
        </div>
      )}
      {quizMsg && <div className="text-[12px] text-muted mt-2">{quizMsg}</div>}
    </div>
  );
}

/** Запись речи → текст. Произношение НЕ оценивается: показываем только распознанный текст. */
export function SpeechRecorder({ lang, onText }: { lang: Lang; onText: (t: string) => void }) {
  const [rec, setRec] = useState<Listener | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && recognitionSupported();
  useEffect(() => () => rec?.stop(), [rec]);
  if (!supported)
    return (
      <div className="text-[12px] text-faint">
        Распознавание речи недоступно в этом браузере. Говорите вслух и проверьте себя по критериям, либо напишите ответ текстом.
      </div>
    );
  return (
    <div>
      <Button
        size="sm"
        variant={rec ? "danger" : "secondary"}
        onClick={() => {
          if (rec) {
            rec.stop();
            setRec(null);
            return;
          }
          setErr(null);
          const l = listen(
            lang,
            (t) => {
              setText(t);
              onText(t);
            },
            (e) => {
              setRec(null);
              if (e) setErr(e);
            },
          );
          if (!l) setErr("Не удалось запустить распознавание.");
          setRec(l);
        }}
      >
        {rec ? <Square size={14} /> : <Mic size={14} />} {rec ? "Остановить" : "Говорить"}
      </Button>
      {text && <div className="mt-2 text-[14px] rounded-xl bg-card-2 hairline p-3">{text}</div>}
      {err && <div className="text-[12px] text-danger mt-1">{err}</div>}
      <div className="text-[11px] text-faint mt-1">Распознанный текст показан как есть. Приложение не оценивает произношение.</div>
    </div>
  );
}
