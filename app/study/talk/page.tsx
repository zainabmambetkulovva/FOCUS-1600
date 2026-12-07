"use client";
/**
 * Разговорная практика без ИИ: ролевые диалоги из уроков (озвучка партнёра + ваша реплика голосом или текстом)
 * и темы для свободного разговора в ChatGPT. Сравнение — только текстовое совпадение слов, произношение не оценивается.
 */
import { useMemo, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Button, Card, Empty, SectionTitle, Segmented, cn } from "@/components/ui";
import { SpeakButton, SpeechRecorder } from "@/components/edu/bits";
import { ChatGPTButton } from "@/components/edu/ChatGPTButton";
import { allLessons } from "@/lib/edu/catalog";
import { normText } from "@/lib/edu/grade";
import type { Lang, SubjectId } from "@/lib/edu/types";

const SUBJ: Record<Lang, SubjectId> = { en: "english", tr: "turkish", zh: "chinese" };
const LANG_NAME: Record<Lang, string> = { en: "английском", tr: "турецком", zh: "китайском" };

const TOPICS: Record<Lang, { title: string; level: string }[]> = {
  en: [
    { title: "Расскажи о своём дне и планах на выходные", level: "A2–B1" },
    { title: "Собеседование на стажировку программиста (IT English)", level: "B1" },
    { title: "Обсуждение статьи для SAT: аргументы за и против", level: "B1–B2" },
    { title: "Заказ еды в кафе и решение проблемы с заказом", level: "A2" },
  ],
  tr: [
    { title: "Tanışma: расскажи о себе и семье", level: "A1" },
    { title: "Alışveriş: покупка одежды на базаре", level: "A1" },
    { title: "Yol sorma: как пройти к станции", level: "A1–A2" },
    { title: "Hafta sonu planları: планы на выходные", level: "A2" },
  ],
  zh: [
    { title: "自我介绍 — представься", level: "HSK1" },
    { title: "买东西 — покупки и цены", level: "HSK1" },
    { title: "时间和日期 — договориться о встрече", level: "HSK1–2" },
    { title: "在饭馆 — в ресторане", level: "HSK1–2" },
  ],
};

function overlap(said: string, target: string, lang: Lang): number {
  if (lang === "zh") {
    const a = [...said.replace(/\s/g, "")];
    const b = [...target.replace(/[\s，。？！,.?!]/g, "")];
    if (!b.length) return 0;
    const pool = [...a];
    let hit = 0;
    for (const ch of b) {
      const i = pool.indexOf(ch);
      if (i >= 0) {
        hit++;
        pool.splice(i, 1);
      }
    }
    return Math.round((hit / b.length) * 100);
  }
  const words = (s: string) => normText(s).split(/\s+/).filter(Boolean);
  const a = words(said);
  const b = words(target);
  if (!b.length) return 0;
  const pool = [...a];
  let hit = 0;
  for (const w of b) {
    const i = pool.indexOf(w);
    if (i >= 0) {
      hit++;
      pool.splice(i, 1);
    }
  }
  return Math.round((hit / b.length) * 100);
}

export default function TalkPage() {
  const [lang, setLang] = useState<Lang>("en");
  const dialogs = useMemo(() => allLessons(SUBJ[lang]).filter((r) => (r.lesson.dialogue?.length ?? 0) >= 2), [lang]);
  const [pick, setPick] = useState<string | null>(null);
  const current = dialogs.find((d) => d.lesson.id === pick) ?? null;

  return (
    <div className="pb-10">
      <BackHeader title="Разговор" sub="Практика речи" />
      <div className="px-4 mt-3">
        <Segmented
          value={lang}
          onChange={(v) => {
            setLang(v);
            setPick(null);
          }}
          options={[
            { value: "en", label: "English" },
            { value: "tr", label: "Türkçe" },
            { value: "zh", label: "中文" },
          ]}
        />
        <p className="text-[12px] text-faint mt-2 px-1">
          Озвучка — голос устройства; ваша речь превращается в текст средствами браузера (нужен интернет). Приложение сравнивает только слова текста и не оценивает произношение.
        </p>

        {current ? (
          <RolePlay key={current.lesson.id} title={current.lesson.title} lines={current.lesson.dialogue!} lang={lang} onBack={() => setPick(null)} />
        ) : (
          <>
            <SectionTitle>Диалоги из уроков</SectionTitle>
            {dialogs.length === 0 ? (
              <Empty title="Диалогов нет" />
            ) : (
              <Card className="divide-y divide-[var(--line)]">
                {dialogs.map((d) => (
                  <button key={d.lesson.id} className="w-full text-left px-4 py-3 active:bg-card-2" onClick={() => setPick(d.lesson.id)}>
                    <div className="text-[14px] font-medium">{d.lesson.title}</div>
                    <div className="text-[11px] text-muted">
                      {d.level} · неделя {d.lesson.week} · {d.lesson.dialogue!.length} реплик
                    </div>
                  </button>
                ))}
              </Card>
            )}

            <SectionTitle>Свободный разговор в ChatGPT</SectionTitle>
            <div className="grid gap-3">
              {TOPICS[lang].map((t) => (
                <Card key={t.title} className="p-4">
                  <div className="font-semibold text-[14px]">{t.title}</div>
                  <div className="text-[12px] text-muted mb-2">Уровень: {t.level}</div>
                  <ChatGPTButton
                    label="Начать в ChatGPT"
                    prompt={`Давай потренируем разговор на ${LANG_NAME[lang]} языке. Тема: «${t.title}». Мой уровень: ${t.level}. Правила: говори короткими фразами моего уровня, задавай мне по одному вопросу, после каждого моего ответа кратко по-русски исправляй ошибки и показывай правильный вариант. Начни первым.`}
                  />
                </Card>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function RolePlay({ title, lines, lang, onBack }: { title: string; lines: { who: string; s: string; t: string; py?: string }[]; lang: Lang; onBack: () => void }) {
  const roles = [...new Set(lines.map((l) => l.who))];
  const [role, setRole] = useState(roles[1] ?? roles[0]);
  const [step, setStep] = useState(0);
  const [said, setSaid] = useState("");
  const [shown, setShown] = useState(false);
  const [log, setLog] = useState<{ i: number; said: string; pct: number }[]>([]);
  const line = lines[step];
  const mine = line && line.who === role;
  const done = step >= lines.length;

  const next = () => {
    setSaid("");
    setShown(false);
    setStep((s) => s + 1);
  };

  return (
    <div className="mt-4">
      <button onClick={onBack} className="text-[13px] text-accent font-semibold">
        ← Все диалоги
      </button>
      <Card className="p-4 mt-2">
        <div className="font-bold">{title}</div>
        <div className="flex items-center gap-2 mt-2 text-[13px]">
          <span className="text-muted">Моя роль:</span>
          {roles.map((r) => (
            <button
              key={r}
              onClick={() => {
                setRole(r);
                setStep(0);
                setLog([]);
              }}
              className={cn("h-7 px-2.5 rounded-full text-[12px] font-semibold hairline", role === r ? "bg-accent-soft text-accent" : "bg-card text-muted")}
            >
              {r}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-2 mt-3">
        {lines.slice(0, step).map((l, i) => {
          const rec = log.find((x) => x.i === i);
          return (
            <div key={i} className={cn("rounded-2xl px-3 py-2 max-w-[88%]", l.who === role ? "bg-accent-soft ml-auto" : "bg-card hairline")}>
              <div className="text-[11px] text-muted font-semibold">{l.who}</div>
              <div className="text-[15px]">{l.s}</div>
              {rec && (
                <div className="text-[11px] text-muted mt-0.5">
                  Вы сказали: «{rec.said || "—"}» · совпадение слов {rec.pct}%
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!done && line && (
        <Card className="p-4 mt-3">
          {!mine ? (
            <>
              <div className="text-[11px] text-muted font-semibold">{line.who}</div>
              <div className="text-[16px] mt-0.5">{line.s}</div>
              {line.py && <div className="text-[12px] text-accent">{line.py}</div>}
              <div className="text-[13px] text-muted">{line.t}</div>
              <div className="flex gap-2 mt-3">
                <SpeakButton text={line.s} lang={lang} />
                <Button size="sm" variant="primary" onClick={next}>
                  Дальше
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="text-[13px] text-muted">Ваша реплика ({line.who}). Смысл: «{line.t}»</div>
              <div className="mt-3">
                <SpeechRecorder lang={lang} onText={setSaid} />
              </div>
              <input className="field w-full mt-2" placeholder="или напишите текстом" value={said} onChange={(e) => setSaid(e.target.value)} autoCapitalize="off" autoCorrect="off" />
              {!shown ? (
                <Button size="sm" variant="primary" className="mt-3" onClick={() => setShown(true)}>
                  Сравнить с образцом
                </Button>
              ) : (
                <div className="mt-3 rounded-xl bg-card-2 hairline p-3">
                  <div className="text-[12px] text-muted">Образец:</div>
                  <div className="text-[15px] font-medium">{line.s}</div>
                  {line.py && <div className="text-[12px] text-accent">{line.py}</div>}
                  <div className="text-[12px] text-muted mt-1">Совпадение слов текста: {overlap(said, line.s, lang)}% (это не оценка произношения)</div>
                  <div className="flex gap-2 mt-2">
                    <SpeakButton text={line.s} lang={lang} label="Образец" />
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setLog((l) => [...l, { i: step, said, pct: overlap(said, line.s, lang) }]);
                        next();
                      }}
                    >
                      Дальше
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {done && (
        <Card className="p-4 mt-3 text-center">
          <Check className="mx-auto text-success" />
          <div className="font-semibold mt-1">Диалог завершён</div>
          {log.length > 0 && <div className="text-[13px] text-muted">Среднее совпадение слов: {Math.round(log.reduce((a, b) => a + b.pct, 0) / log.length)}%</div>}
          <Button
            className="mt-3"
            onClick={() => {
              setStep(0);
              setLog([]);
            }}
          >
            <RotateCcw size={15} /> Ещё раз
          </Button>
          <ChatGPTButton
            className="mt-3"
            label="Разобрать мои реплики в ChatGPT"
            prompt={`Я практиковал(а) диалог на ${LANG_NAME[lang]} языке («${title}»). Мои реплики (распознаны из речи, произношение по тексту оценить нельзя):\n${log.map((x) => `— образец: ${lines[x.i].s}\n  я сказал(а): ${x.said || "(пусто)"}`).join("\n")}\n\nУкажи ошибки в словах и грамматике, объясни по-русски кратко.`}
          />
        </Card>
      )}
    </div>
  );
}
