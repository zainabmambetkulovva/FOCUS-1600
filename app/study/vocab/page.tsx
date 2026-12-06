"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Plus, Search, Trash2 } from "lucide-react";
import { Button, Card, Empty, Field, Segmented, Sheet, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live, put, remove } from "@/lib/client/store";
import { reviewWord } from "@/lib/client/actions";
import { useNow } from "@/lib/client/hooks";
import type { VocabularyWord } from "@/lib/types";

export default function VocabPage() {
  const [tab, setTab] = useState<"review" | "list">("review");
  const now = useNow(30_000);
  const words = useLiveQuery(async () => live(await db().vocabularyWord.toArray()), []);
  const [addOpen, setAddOpen] = useState(false);
  if (!words || now === null) return null;
  const due = words.filter((w) => w.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
  const learned = words.filter((w) => w.learnedAt).length;

  return (
    <div>
      <header className="safe-top px-4 pt-2 flex items-center gap-2">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight">Словарь</h1>
        <button onClick={() => setAddOpen(true)} className="ml-auto h-9 w-9 rounded-full bg-accent text-white flex items-center justify-center" aria-label="Добавить слово">
          <Plus size={18} />
        </button>
      </header>
      <div className="px-4 mt-4 grid grid-cols-3 gap-3">
        <Mini label="К повторению" value={due.length} accent />
        <Mini label="Выучено" value={learned} />
        <Mini label="Всего" value={words.length} />
      </div>
      <div className="px-4 mt-4">
        <Segmented value={tab} onChange={setTab} options={[{ value: "review", label: "Повторение" }, { value: "list", label: "Все слова" }]} />
      </div>
      <div className="px-4 mt-4">{tab === "review" ? <Review due={due} /> : <WordList words={words} now={now} />}</div>
      <AddWordSheet open={addOpen} onClose={() => setAddOpen(false)} existing={words} />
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

function Review({ due }: { due: VocabularyWord[] }) {
  const [flipped, setFlipped] = useState(false);
  const card = due[0];
  if (!card) return <Empty title="Все слова повторены 🎉" text="Новые карточки появятся по расписанию интервального повторения." />;
  const grade = async (g: number) => {
    setFlipped(false);
    await reviewWord(card, g);
  };
  return (
    <div>
      <AnimatePresence mode="wait">
        <motion.button
          key={card.id + String(flipped)}
          initial={{ rotateY: flipped ? -90 : 0, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setFlipped((f) => !f)}
          className="w-full min-h-[260px] rounded-[28px] bg-card hairline p-6 flex flex-col items-center justify-center text-center relative overflow-hidden"
        >
          <div className="absolute -top-16 -right-16 h-44 w-44 rounded-full bg-[#22D3EE] blur-3xl opacity-15" />
          {!flipped ? (
            <>
              <div className="text-[34px] font-bold tracking-tight">{card.word}</div>
              <div className="text-[13px] text-muted mt-3">Нажмите, чтобы увидеть значение</div>
            </>
          ) : (
            <>
              <div className="text-[22px] font-bold">{card.word}</div>
              <div className="text-[16px] mt-3">{card.definition}</div>
              {card.translation && <div className="text-[15px] text-accent mt-2">{card.translation}</div>}
              {card.example && <div className="text-[14px] text-muted italic mt-3">“{card.example}”</div>}
            </>
          )}
        </motion.button>
      </AnimatePresence>
      <div className="text-center text-[12px] text-faint mt-2">Осталось: {due.length}</div>
      {flipped ? (
        <div className="grid grid-cols-4 gap-2 mt-4">
          <Button variant="danger" onClick={() => grade(0)}>
            Снова
          </Button>
          <Button onClick={() => grade(3)}>Трудно</Button>
          <Button onClick={() => grade(4)}>Хорошо</Button>
          <Button variant="success" onClick={() => grade(5)}>
            Легко
          </Button>
        </div>
      ) : (
        <Button variant="primary" size="lg" className="w-full mt-4" onClick={() => setFlipped(true)}>
          Показать ответ
        </Button>
      )}
    </div>
  );
}

function WordList({ words, now }: { words: VocabularyWord[]; now: number }) {
  const [q, setQ] = useState("");
  const list = useMemo(
    () => words.filter((w) => !q || w.word.toLowerCase().includes(q.toLowerCase()) || (w.translation ?? "").toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.word.localeCompare(b.word)),
    [words, q],
  );
  return (
    <>
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className="field pl-10" placeholder="Поиск" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card className="divide-y divide-[var(--line)]">
        {list.map((w) => {
          const days = Math.ceil((w.dueAt - now) / 86_400_000);
          return (
            <div key={w.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="font-semibold">
                  {w.word} {w.learnedAt && <span className="text-success text-[12px]">✓</span>}
                </div>
                <div className="text-[13px] text-muted truncate">{w.translation || w.definition}</div>
              </div>
              <div className="text-[11px] text-faint text-right shrink-0">{days <= 0 ? "сегодня" : `через ${days} дн.`}</div>
              <button aria-label="Удалить" onClick={() => remove("vocabularyWord", [w.id])} className="text-faint">
                <Trash2 size={15} />
              </button>
            </div>
          );
        })}
      </Card>
    </>
  );
}

function AddWordSheet({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: VocabularyWord[] }) {
  const [word, setWord] = useState("");
  const [def, setDef] = useState("");
  const [tr, setTr] = useState("");
  const [ex, setEx] = useState("");
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Новое слово">
      <Field label="Слово">
        <input className="field" value={word} onChange={(e) => setWord(e.target.value)} autoCapitalize="none" />
      </Field>
      <Field label="Определение (англ.)">
        <input className="field" value={def} onChange={(e) => setDef(e.target.value)} />
      </Field>
      <Field label="Перевод">
        <input className="field" value={tr} onChange={(e) => setTr(e.target.value)} />
      </Field>
      <Field label="Пример">
        <input className="field" value={ex} onChange={(e) => setEx(e.target.value)} />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          const w = word.trim();
          if (!w || !def.trim()) {
            toast({ text: "Нужны слово и определение", kind: "error" });
            return;
          }
          if (existing.some((x) => x.word.toLowerCase() === w.toLowerCase())) {
            toast({ text: "Это слово уже есть", kind: "error" });
            return;
          }
          await put("vocabularyWord", { word: w, definition: def.trim(), translation: tr.trim() || null, example: ex.trim() || null, ease: 2.5, intervalDays: 0, reps: 0, lapses: 0, dueAt: Date.now(), learnedAt: null });
          setWord("");
          setDef("");
          setTr("");
          setEx("");
          toast({ text: "Слово добавлено", kind: "success" });
        }}
      >
        Добавить
      </Button>
    </Sheet>
  );
}
