"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus, Search, Star, Trash2 } from "lucide-react";
import { Button, Card, Empty, Field, Segmented, Sheet, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live, patch, put, remove } from "@/lib/client/store";
import { reviewWord } from "@/lib/client/actions";
import { useNow } from "@/lib/client/hooks";
import { getLearningSettings } from "@/lib/client/edu";
import { GRADES, masteryLabel, SRS_STEPS } from "@/lib/edu/srs";
import { wordMatches } from "@/lib/edu/grade";
import { SpeakButton } from "@/components/edu/bits";
import { dateKey } from "@/lib/time";
import type { VocabularyWord, WordLang } from "@/lib/types";
import type { Lang } from "@/lib/edu/types";
import { SelectField } from "@/components/pickers";

const LANGS: { value: WordLang | "all"; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "en", label: "English" },
  { value: "tr", label: "Türkçe" },
  { value: "zh", label: "中文" },
  { value: "math", label: "Math" },
];

type Mode = "front" | "reverse" | "audio" | "type";
const MODES: { value: Mode; label: string }[] = [
  { value: "front", label: "Слово → смысл" },
  { value: "reverse", label: "Перевод → слово" },
  { value: "audio", label: "На слух" },
  { value: "type", label: "Написать" },
];

const speechLang = (l: WordLang): Lang | null => (l === "math" ? null : l);

export default function VocabPage() {
  const [tab, setTab] = useState<"review" | "list">("review");
  const [lang, setLang] = useState<WordLang | "all">("all");
  const now = useNow(30_000);
  const data = useLiveQuery(async () => {
    const [w, r] = await Promise.all([db().vocabularyWord.toArray(), db().vocabularyReview.toArray()]);
    return { words: live(w), reviews: live(r) };
  }, []);
  const [addOpen, setAddOpen] = useState(false);
  const [dailyNew, setDailyNew] = useState(10);
  const [rate, setRate] = useState(0.9);
  useEffect(() => {
    getLearningSettings().then((s) => {
      setDailyNew(s.dailyNewWords);
      setRate(s.ttsRate);
    });
  }, []);

  const model = useMemo(() => {
    if (!data || now === null) return null;
    const words = data.words.filter((w) => lang === "all" || w.language === lang);
    const today = dateKey(now);
    // Новые слова, впервые повторённые сегодня (лимит новых слов в день).
    const firstReview = new Map<string, string>();
    for (const r of [...data.reviews].sort((a, b) => a.reviewedAt - b.reviewedAt)) if (!firstReview.has(r.wordId)) firstReview.set(r.wordId, r.date);
    const newToday = [...firstReview.values()].filter((d) => d === today).length;
    const isNew = (w: VocabularyWord) => !w.lastReviewedAt && w.reps === 0 && w.lapses === 0;
    const dueOld = words.filter((w) => !isNew(w) && w.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
    const newAvail = words.filter(isNew).sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.dueAt - b.dueAt);
    const newSlots = Math.max(0, dailyNew - newToday);
    return { words, due: [...dueOld, ...newAvail.slice(0, newSlots)], newLeft: newAvail.length, newSlots, learned: words.filter((w) => w.learnedAt).length };
  }, [data, now, lang, dailyNew]);

  if (!model || now === null) return null;

  return (
    <div className="pb-8">
      <header className="safe-top px-4 pt-2 pb-2 sticky top-0 z-20 glass flex items-center gap-2">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight">Словарь</h1>
        <button onClick={() => setAddOpen(true)} className="ml-auto h-9 w-9 rounded-full bg-accent text-white flex items-center justify-center" aria-label="Добавить слово">
          <Plus size={18} />
        </button>
      </header>
      <div className="px-4 mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
        {LANGS.map((l) => (
          <button key={l.value} onClick={() => setLang(l.value)} className={cn("h-8 px-3 rounded-full text-[13px] font-semibold hairline shrink-0", lang === l.value ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
            {l.label}
          </button>
        ))}
      </div>
      <div className="px-4 mt-3 grid grid-cols-3 gap-3">
        <Mini label="К повторению" value={model.due.length} accent />
        <Mini label="Выучено" value={model.learned} />
        <Mini label="Всего" value={model.words.length} />
      </div>
      <div className="px-4 mt-3">
        <Segmented value={tab} onChange={setTab} options={[{ value: "review", label: "Повторение" }, { value: "list", label: "Все слова" }]} />
      </div>
      <div className="px-4 mt-3">
        {tab === "review" ? <Review due={model.due} rate={rate} newSlots={model.newSlots} newLeft={model.newLeft} /> : <WordList words={model.words} now={now} rate={rate} />}
      </div>
      <p className="px-5 mt-4 text-[11px] text-faint">
        Интервалы: {SRS_STEPS.join(" → ")} дней. «Выучено» — только если слово вспомнили после интервала ≥ 7 дней. Новых слов в день: {dailyNew} (меняется в настройках обучения).
      </p>
      <AddWordSheet open={addOpen} onClose={() => setAddOpen(false)} existing={data?.words ?? []} />
    </div>
  );
}

function Mini({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <Card className="p-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={cn("text-[24px] font-bold tabular", accent && "text-accent")}>{value}</div>
    </Card>
  );
}

function Review({ due, rate, newSlots, newLeft }: { due: VocabularyWord[]; rate: number; newSlots: number; newLeft: number }) {
  const [mode, setMode] = useState<Mode>("front");
  const [flipped, setFlipped] = useState(false);
  const [typed, setTyped] = useState("");
  const [typedOk, setTypedOk] = useState<boolean | null>(null);
  const card = due[0];
  if (!card)
    return (
      <Empty
        mood="proud"
        title="На сейчас всё повторено"
        text={newLeft > 0 && newSlots === 0 ? "Лимит новых слов на сегодня исчерпан — новые появятся завтра." : "Новые слова добавляются из уроков после зачёта мини-теста."}
      />
    );
  const sl = speechLang(card.language);
  const effMode: Mode = mode === "audio" && !sl ? "front" : mode;
  const grade = async (g: number) => {
    setFlipped(false);
    setTyped("");
    setTypedOk(null);
    await reviewWord(card, g, effMode);
  };
  const meaning = card.translation || card.definition;
  const front =
    effMode === "reverse" || effMode === "type" ? (
      <>
        <div className="text-[24px] font-bold">{meaning}</div>
        {card.translationKy && <div className="text-[13px] text-muted mt-1">кырг.: {card.translationKy}</div>}
      </>
    ) : effMode === "audio" ? (
      <>
        <SpeakButton text={card.word} lang={sl!} rate={rate} size="md" label="Прослушать" />
        <div className="text-[13px] text-muted mt-3">Вспомните слово и значение</div>
      </>
    ) : (
      <>
        <div className="text-[34px] font-bold tracking-tight">{card.word}</div>
        {card.pinyin && card.language === "zh" && <div className="text-[13px] text-faint mt-1">pinyin скрыт</div>}
      </>
    );
  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3">
        {MODES.map((m) => (
          <button key={m.value} onClick={() => setMode(m.value)} className={cn("h-7 px-2.5 rounded-full text-[12px] font-semibold hairline shrink-0", mode === m.value ? "bg-accent-soft text-accent" : "bg-card text-muted")}>
            {m.label}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={card.id + String(flipped)}
          initial={{ rotateY: flipped ? -90 : 0, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => effMode !== "type" && setFlipped((f) => !f)}
          className="w-full min-h-[240px] rounded-[28px] bg-card hairline p-6 flex flex-col items-center justify-center text-center relative overflow-hidden cursor-pointer"
        >
          <div className="absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#22D3EE] blur-3xl opacity-15" />
          {!flipped ? (
            front
          ) : (
            <>
              <div className="text-[26px] font-bold">{card.word}</div>
              {card.pinyin && <div className="text-[15px] text-accent">{card.pinyin}</div>}
              <div className="text-[16px] mt-2">{meaning}</div>
              {card.translationKy && <div className="text-[13px] text-muted">кырг.: {card.translationKy}</div>}
              {card.definition && card.definition !== meaning && <div className="text-[13px] text-muted mt-1">{card.definition}</div>}
              {card.example && <div className="text-[14px] text-muted italic mt-3">“{card.example}”</div>}
              {card.exampleTranslation && <div className="text-[12px] text-faint">{card.exampleTranslation}</div>}
              {sl && (
                <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                  <SpeakButton text={card.word} lang={sl} rate={rate} />
                </div>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <div className="text-center text-[12px] text-faint mt-2">
        Осталось: {due.length} · {masteryLabel(card).label}
      </div>
      {effMode === "type" && !flipped && (
        <div className="mt-3">
          <input
            className="field w-full"
            placeholder="Напишите слово"
            value={typed}
            autoCapitalize="off"
            autoCorrect="off"
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (setTypedOk(wordMatches(typed, card.word, card.pinyin)), setFlipped(true))}
          />
          <Button
            variant="primary"
            size="lg"
            className="w-full mt-2"
            onClick={() => {
              setTypedOk(wordMatches(typed, card.word, card.pinyin));
              setFlipped(true);
            }}
          >
            Проверить
          </Button>
        </div>
      )}
      {flipped && typedOk !== null && <div className={cn("text-center mt-2 font-semibold", typedOk ? "text-success" : "text-danger")}>{typedOk ? "Написано верно" : `Неверно: «${typed || "—"}»`}</div>}
      {flipped ? (
        <div className="grid grid-cols-4 gap-2 mt-4">
          {GRADES.map((g) => (
            <Button key={g.grade} variant={g.grade === 0 ? "danger" : g.grade === 5 ? "success" : "secondary"} onClick={() => grade(typedOk === false && g.grade > 0 ? 0 : g.grade)} disabled={typedOk === false && g.grade > 0}>
              {g.label}
            </Button>
          ))}
        </div>
      ) : (
        effMode !== "type" && (
          <Button variant="primary" size="lg" className="w-full mt-4" onClick={() => setFlipped(true)}>
            Показать ответ
          </Button>
        )
      )}
    </div>
  );
}

function WordList({ words, now, rate }: { words: VocabularyWord[]; now: number; rate: number }) {
  const [q, setQ] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return words
      .filter((w) => !onlyFav || w.favorite)
      .filter((w) => !n || w.word.toLowerCase().includes(n) || (w.translation ?? "").toLowerCase().includes(n) || (w.pinyin ?? "").toLowerCase().includes(n) || (w.translationKy ?? "").toLowerCase().includes(n))
      .sort((a, b) => a.word.localeCompare(b.word));
  }, [words, q, onlyFav]);
  return (
    <>
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="field pl-10" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <button onClick={() => setOnlyFav((v) => !v)} aria-label="Избранное" className={cn("h-12 w-12 rounded-2xl hairline flex items-center justify-center", onlyFav ? "bg-accent-soft text-accent" : "bg-card text-muted")}>
          <Star size={18} />
        </button>
      </div>
      {list.length === 0 ? (
        <Empty title="Слов нет" text="Слова уроков добавляются после зачёта мини-теста; можно добавить и вручную." />
      ) : (
        <Card className="divide-y divide-[var(--line)]">
          {list.slice(0, 400).map((w) => {
            const days = Math.ceil((w.dueAt - now) / 86_400_000);
            const sl = speechLang(w.language);
            return (
              <div key={w.id} className="flex items-center gap-2 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold">
                    {w.word} {w.pinyin && <span className="text-[12px] text-accent font-normal">{w.pinyin}</span>}
                  </div>
                  <div className="text-[13px] text-muted truncate">{w.translation || w.definition}</div>
                  <div className="text-[11px] text-faint">
                    {masteryLabel(w).label} · {w.learnedAt || w.reps || w.lastReviewedAt ? (days <= 0 ? "повтор сегодня" : `через ${days} дн.`) : "новое"}
                  </div>
                </div>
                {sl && <SpeakButton text={w.word} lang={sl} rate={rate} label="" />}
                <button aria-label="Избранное" onClick={() => patch("vocabularyWord", w.id, { favorite: !w.favorite })} className={w.favorite ? "text-[#FBBF24]" : "text-faint"}>
                  <Star size={16} fill={w.favorite ? "currentColor" : "none"} />
                </button>
                <button aria-label="Удалить" onClick={() => remove("vocabularyWord", [w.id])} className="text-faint">
                  <Trash2 size={15} />
                </button>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}

function AddWordSheet({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: VocabularyWord[] }) {
  const [language, setLanguage] = useState<WordLang>("en");
  const [word, setWord] = useState("");
  const [tr, setTr] = useState("");
  const [ky, setKy] = useState("");
  const [py, setPy] = useState("");
  const [def, setDef] = useState("");
  const [ex, setEx] = useState("");
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Новое слово" full>
      <Field label="Язык">
        <SelectField
          title="Язык"
          value={language}
          onChange={(v) => setLanguage(v as WordLang)}
          options={[
            { value: "en", label: "English" },
            { value: "tr", label: "Türkçe" },
            { value: "zh", label: "中文" },
            { value: "math", label: "Математический термин" },
          ]}
        />
      </Field>
      <Field label="Слово">
        <input className="field" value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="none" />
      </Field>
      {language === "zh" && (
        <Field label="Pinyin">
          <input className="field" value={py} onChange={(e) => setPy(e.target.value)} placeholder="nǐ hǎo" />
        </Field>
      )}
      <Field label="Перевод (рус.)">
        <input className="field" value={tr} onChange={(e) => setTr(e.target.value)} />
      </Field>
      <Field label="Котормо (кырг.) — необязательно">
        <input className="field" value={ky} onChange={(e) => setKy(e.target.value)} />
      </Field>
      {language === "en" && (
        <Field label="Определение (англ.) — необязательно">
          <input className="field" value={def} onChange={(e) => setDef(e.target.value)} />
        </Field>
      )}
      <Field label="Пример">
        <input className="field" value={ex} onChange={(e) => setEx(e.target.value)} />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          const w = word.trim();
          if (!w || !tr.trim()) return toast({ text: "Нужны слово и перевод", kind: "error" });
          if (existing.some((x) => x.language === language && x.word.toLowerCase() === w.toLowerCase())) return toast({ text: "Это слово уже есть", kind: "error" });
          await put("vocabularyWord", {
            language,
            category: "general",
            word: w,
            definition: def.trim() || tr.trim(),
            translation: tr.trim(),
            translationKy: ky.trim() || null,
            pinyin: py.trim() || null,
            example: ex.trim() || null,
            exampleTranslation: null,
            favorite: false,
            source: "manual",
            lessonId: null,
            lastReviewedAt: null,
            ease: 2.5,
            intervalDays: 0,
            reps: 0,
            lapses: 0,
            dueAt: Date.now(),
            learnedAt: null,
          });
          setWord("");
          setDef("");
          setTr("");
          setKy("");
          setPy("");
          setEx("");
          toast({ text: "Слово добавлено", kind: "success" });
        }}
      >
        Добавить
      </Button>
    </Sheet>
  );
}
