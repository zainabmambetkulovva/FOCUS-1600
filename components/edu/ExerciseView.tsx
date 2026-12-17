"use client";
/**
 * Одно задание. Правильный ответ и объяснение показываются ТОЛЬКО после проверки (reveal).
 * Значение ответа контролируется родителем: число (выбор, тон), строка (ввод) или массив строк (порядок, соответствие).
 */
import { useMemo, useState } from "react";
import { Check, Lightbulb, X } from "lucide-react";
import { cn } from "@/components/ui";
import { Rich } from "./Rich";
import { ChatGPTButton, checkPrompt } from "./ChatGPTButton";
import { HanziBox, MathKeys, SpeakButton, SpeechRecorder, ToneContour } from "./bits";
import type { CheckResult, UserAnswer } from "@/lib/edu/grade";
import { seededShuffle, toneName } from "@/lib/edu/grade";
import type { Exercise } from "@/lib/edu/types";
import { isGraded } from "@/lib/edu/types";
import { SelectField } from "@/components/pickers";

export interface ExerciseViewProps {
  ex: Exercise;
  id: string;
  value: UserAnswer;
  onChange: (v: UserAnswer) => void;
  /** Результат проверки; пока null — ответы скрыты. */
  result?: CheckResult | null;
  ttsRate?: number;
  index?: number;
  showHint?: boolean;
}

const KIND_RU: Record<Exercise["kind"], string> = {
  choice: "Выбор ответа",
  fill: "Заполните пропуск",
  order: "Составьте предложение",
  match: "Соответствие",
  translate: "Перевод",
  math: "Задача",
  dictation: "Диктант",
  tone: "Тон",
  write: "Письмо",
  speak: "Говорение",
  hanzi: "Иероглиф",
};

export function ExerciseView({ ex, id, value, onChange, result, ttsRate = 0.9, index, showHint = true }: ExerciseViewProps) {
  const locked = !!result;
  const [hint, setHint] = useState(false);
  return (
    <div>
      <div className="flex items-center gap-2 text-[12px] text-muted font-semibold uppercase tracking-[0.06em]">
        {index !== undefined && <span className="tabular">{index + 1}.</span>}
        <span>{KIND_RU[ex.kind]}</span>
        {ex.difficulty && ex.difficulty !== "easy" && <span className="text-faint normal-case">· {ex.difficulty === "hard" ? "сложное" : "среднее"}</span>}
      </div>
      <Body ex={ex} id={id} value={value} onChange={onChange} locked={locked} ttsRate={ttsRate} result={result} />
      {showHint && ex.hint && !locked && (
        <button type="button" onClick={() => setHint((h) => !h)} className="mt-2 text-[13px] text-accent inline-flex items-center gap-1">
          <Lightbulb size={14} /> {hint ? <Rich text={ex.hint} /> : "Подсказка"}
        </button>
      )}
      {result && <Feedback ex={ex} result={result} value={value} />}
    </div>
  );
}

function Body({ ex, id, value, onChange, locked, ttsRate, result }: { ex: Exercise; id: string; value: UserAnswer; onChange: (v: UserAnswer) => void; locked: boolean; ttsRate: number; result?: CheckResult | null }) {
  switch (ex.kind) {
    case "choice":
      return (
        <div className="mt-2">
          {ex.passage && <Rich as="div" text={ex.passage} className="text-[14px] leading-relaxed rounded-2xl bg-card-2 hairline p-3 mb-3 whitespace-pre-line" />}
          {ex.say && (
            <div className="mb-2">
              <SpeakButton text={ex.say.text} lang={ex.say.lang} rate={ttsRate} label="Прослушать" />
            </div>
          )}
          <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
          <div className="grid gap-2 mt-3">
            {ex.options.map((o, i) => {
              const picked = value === i;
              const right = locked && i === ex.answer;
              const wrong = locked && picked && i !== ex.answer;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={locked}
                  onClick={() => onChange(i)}
                  className={cn(
                    "text-left rounded-2xl px-4 py-3 hairline text-[15px] flex items-center gap-3 transition-colors",
                    picked && !locked && "bg-accent-soft border-accent/50",
                    right && "bg-success/15 border-success/50",
                    wrong && "bg-danger/15 border-danger/50",
                    !picked && !right && "bg-card-2",
                  )}
                >
                  <span className={cn("h-6 w-6 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0", picked ? "bg-accent text-white" : "bg-card hairline text-muted")}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <Rich text={o} className="flex-1" />
                </button>
              );
            })}
          </div>
        </div>
      );
    case "tone":
      return (
        <div className="mt-2">
          <div className="flex items-center gap-3">
            <div className="text-[34px] font-bold">{ex.syllable.normalize("NFD").replace(/[̀-ͯ]/g, "")}</div>
            <SpeakButton text={ex.syllable} lang="zh" rate={ttsRate} />
          </div>
          <div className="text-[13px] text-muted mt-1">Прослушайте и выберите тон (знак скрыт до проверки).</div>
          <div className="grid grid-cols-5 gap-1.5 mt-3">
            {[1, 2, 3, 4, 5].map((t) => (
              <button
                key={t}
                type="button"
                disabled={locked}
                onClick={() => onChange(t)}
                className={cn(
                  "rounded-2xl hairline py-2 flex flex-col items-center",
                  value === t ? "bg-accent-soft border-accent/50" : "bg-card-2",
                  locked && t === ex.answer && "bg-success/15 border-success/50",
                )}
              >
                <ToneContour tone={t} size={40} />
                <span className="text-[11px] font-semibold mt-0.5">{t === 5 ? "лёгкий" : `${t}-й`}</span>
              </button>
            ))}
          </div>
        </div>
      );
    case "fill":
    case "translate":
    case "dictation":
      return (
        <div className="mt-2">
          {ex.kind === "dictation" ? (
            <div className="flex items-center gap-2">
              <SpeakButton text={ex.text} lang={ex.lang} rate={ttsRate} size="md" label="Прослушать" />
              <SpeakButton text={ex.text} lang={ex.lang} rate={Math.max(0.5, ttsRate - 0.3)} label="Медленно" />
            </div>
          ) : (
            <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
          )}
          <TextInput value={value} onChange={onChange} locked={locked} placeholder={ex.kind === "dictation" ? "Запишите услышанное" : "Ваш ответ"} multiline={ex.kind === "translate"} />
        </div>
      );
    case "math":
      return (
        <div className="mt-2">
          <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
          <TextInput value={value} onChange={onChange} locked={locked} placeholder={mathPlaceholder(ex.mode)} mono />
          {!locked && <MathKeys onKey={(k) => onChange(`${typeof value === "string" ? value : ""}${k}`)} />}
          {result?.unparsed && <div className="text-[12px] text-danger mt-1">Ответ не удалось распознать как число или выражение.</div>}
        </div>
      );
    case "order":
      return <OrderInput ex={ex} id={id} value={value} onChange={onChange} locked={locked} />;
    case "match":
      return <MatchInput ex={ex} id={id} value={value} onChange={onChange} locked={locked} />;
    case "write":
      return (
        <div className="mt-2">
          <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
          <Criteria list={ex.criteria} />
          <TextInput value={value} onChange={onChange} locked={locked} placeholder="Напишите ответ" multiline rows={6} />
          <ChatGPTButton className="mt-2" prompt={checkPrompt({ task: ex.q, answer: typeof value === "string" ? value : "", lang: ex.lang, criteria: ex.criteria })} />
        </div>
      );
    case "speak":
      return (
        <div className="mt-2">
          <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
          {ex.target && (
            <div className="mt-2 flex items-center gap-2 flex-wrap">
              <span className="text-[15px] rounded-xl bg-card-2 hairline px-3 py-2">{ex.target}</span>
              <SpeakButton text={ex.target} lang={ex.lang} rate={ttsRate} label="Образец" />
            </div>
          )}
          <Criteria list={ex.criteria} />
          {!locked && (
            <div className="mt-3">
              <SpeechRecorder lang={ex.lang} onText={(t) => onChange(t)} />
            </div>
          )}
          <TextInput value={value} onChange={onChange} locked={locked} placeholder="Распознанный текст или ваш ответ текстом" multiline />
          <ChatGPTButton className="mt-2" prompt={checkPrompt({ task: `${ex.q}${ex.target ? ` (образец: ${ex.target})` : ""} — ответ записан распознаванием речи, проверь грамматику и лексику; произношение по тексту оценить нельзя`, answer: typeof value === "string" ? value : "", lang: ex.lang, criteria: ex.criteria })} />
        </div>
      );
    case "hanzi":
      return (
        <div className="mt-2 flex flex-col items-center">
          <div className="text-[15px] text-muted mb-2">
            {ex.pinyin} — {ex.meaning}
          </div>
          <HanziBox char={ex.char} />
        </div>
      );
  }
}

function mathPlaceholder(mode?: string) {
  if (mode === "pair") return "(x; y)";
  if (mode === "set") return "все корни через «;»";
  if (mode === "expr") return "выражение, например x^2-4";
  return "число, дробь 3/4, √2, 5π";
}

function TextInput({ value, onChange, locked, placeholder, multiline, mono, rows = 3 }: { value: UserAnswer; onChange: (v: UserAnswer) => void; locked: boolean; placeholder?: string; multiline?: boolean; mono?: boolean; rows?: number }) {
  const v = typeof value === "string" ? value : "";
  const common = {
    value: v,
    disabled: locked,
    placeholder,
    autoCapitalize: "off",
    autoCorrect: "off",
    spellCheck: false,
    className: cn("field mt-3 w-full", mono && "font-mono"),
  } as const;
  return multiline ? <textarea {...common} rows={rows} onChange={(e) => onChange(e.target.value)} /> : <input {...common} onChange={(e) => onChange(e.target.value)} enterKeyHint="done" />;
}

function Criteria({ list }: { list: string[] }) {
  return (
    <ul className="mt-2 grid gap-1">
      {list.map((c, i) => (
        <li key={i} className="text-[13px] text-muted flex gap-2">
          <span className="text-accent">•</span>
          <Rich text={c} />
        </li>
      ))}
    </ul>
  );
}

function OrderInput({ ex, id, value, onChange, locked }: { ex: Extract<Exercise, { kind: "order" }>; id: string; value: UserAnswer; onChange: (v: UserAnswer) => void; locked: boolean }) {
  const pool = useMemo(() => seededShuffle(ex.tokens.map((t, i) => ({ t, i })), id), [ex.tokens, id]);
  const [picked, setPicked] = useState<number[]>(() => {
    // Восстановление из значения (после возврата к заданию).
    const arr = Array.isArray(value) ? value : [];
    const used = new Set<number>();
    return arr.map((tok) => {
      const p = pool.find((x) => x.t === tok && !used.has(x.i));
      if (p) used.add(p.i);
      return p?.i ?? -1;
    }).filter((i) => i >= 0);
  });
  const set = (next: number[]) => {
    setPicked(next);
    onChange(next.map((i) => ex.tokens[i]));
  };
  return (
    <div className="mt-2">
      <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
      <div className="min-h-[52px] mt-3 rounded-2xl bg-card-2 hairline p-2 flex flex-wrap gap-1.5">
        {picked.length === 0 && <span className="text-[13px] text-faint p-1.5">Нажимайте слова по порядку</span>}
        {picked.map((i, k) => (
          <button key={`${i}-${k}`} type="button" disabled={locked} onClick={() => set(picked.filter((_, j) => j !== k))} className="h-9 px-3 rounded-xl bg-accent-soft text-accent text-[15px] font-semibold">
            {ex.tokens[i]}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {pool
          .filter((p) => !picked.includes(p.i))
          .map((p) => (
            <button key={p.i} type="button" disabled={locked} onClick={() => set([...picked, p.i])} className="h-9 px-3 rounded-xl bg-card hairline text-[15px] font-medium">
              {p.t}
            </button>
          ))}
      </div>
    </div>
  );
}

function MatchInput({ ex, id, value, onChange, locked }: { ex: Extract<Exercise, { kind: "match" }>; id: string; value: UserAnswer; onChange: (v: UserAnswer) => void; locked: boolean }) {
  const rights = useMemo(() => seededShuffle(ex.pairs.map(([, r]) => r), `${id}:r`), [ex.pairs, id]);
  const arr = Array.isArray(value) ? value : ex.pairs.map(() => "");
  return (
    <div className="mt-2">
      <Rich as="div" text={ex.q} className="text-[16px] font-medium leading-snug" />
      <div className="grid gap-2 mt-3">
        {ex.pairs.map(([l], i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="flex-1 min-w-0 rounded-xl bg-card-2 hairline px-3 py-2.5 text-[15px] font-medium">
              <Rich text={l} />
            </div>
            <span className="text-muted">→</span>
            <div className="flex-1 min-w-0">
              <SelectField
                title="Выберите пару"
                disabled={locked}
                value={arr[i] ?? ""}
                placeholder="—"
                className="!h-11"
                onChange={(v) => {
                  const next = [...arr];
                  next[i] = v;
                  onChange(next);
                }}
                options={rights.map((r) => ({ value: r, label: r }))}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Feedback({ ex, result, value }: { ex: Exercise; result: CheckResult; value: UserAnswer }) {
  const graded = isGraded(ex);
  return (
    <div className={cn("mt-3 rounded-2xl p-3 text-[14px]", !graded ? "bg-card-2 hairline" : result.correct ? "bg-success/12" : "bg-danger/12")}>
      {graded && (
        <div className={cn("flex items-center gap-1.5 font-semibold", result.correct ? "text-success" : "text-danger")}>
          {result.correct ? <Check size={16} /> : <X size={16} />}
          {result.correct ? "Верно" : value === null || value === "" ? "Нет ответа" : "Неверно"}
        </div>
      )}
      {graded && !result.correct && (
        <div className="mt-1.5">
          <span className="text-muted">Правильный ответ: </span>
          {ex.kind === "tone" ? toneName(ex.answer) : <Rich text={result.expected} className="font-semibold" />}
        </div>
      )}
      {ex.kind === "math" && ex.steps.length > 0 && (
        <ol className="mt-2 grid gap-1 list-decimal pl-5">
          {ex.steps.map((s, i) => (
            <li key={i}>
              <Rich text={s} />
            </li>
          ))}
        </ol>
      )}
      {ex.explain && !(ex.kind === "math" && ex.steps[ex.steps.length - 1] === ex.explain) && <Rich as="div" text={ex.explain} className="mt-1.5 text-muted" />}
      {!graded && ex.kind === "write" && ex.sample && (
        <div className="mt-2">
          <div className="text-muted text-[12px]">Пример ответа:</div>
          <Rich as="div" text={ex.sample} className="mt-0.5" />
        </div>
      )}
      {!graded && <div className="text-[12px] text-faint mt-1.5">Открытое задание: автоматически не оценивается и не входит в процент.</div>}
    </div>
  );
}
