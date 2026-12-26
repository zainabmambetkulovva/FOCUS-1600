"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, Check, ChevronLeft, ExternalLink, Flag, Plus, Target, Trash2 } from "lucide-react";
import { Button, Card, Field, Pill, ProgressRing, Segmented, SectionTitle, Sheet, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live, patch, put, remove } from "@/lib/client/store";
import { logManualSession, updateSettings } from "@/lib/client/actions";
import { useNow, useSettings } from "@/lib/client/hooks";
import { bestSat, latestSat, sessionMinutes } from "@/lib/metrics";
import { SAT_LINKS, SAT_MILESTONES } from "@/lib/defaults";
import { dateKey, diffDays, formatDateLong, formatDateShort, formatMinutesHuman } from "@/lib/time";
import type { SATResult, SATTopic } from "@/lib/types";
import { ErrorJournal } from "@/components/edu/ErrorJournal";
import { DateField, SelectField } from "@/components/pickers";

type Tab = "overview" | "topics" | "errors" | "history";

export default function SatPage() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div>
      <header className="safe-top px-4 pt-2 pb-2 sticky top-0 z-20 glass flex items-center gap-2">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight">SAT</h1>
        <Pill color="#5B52FF" className="ml-auto">
          <Target size={12} /> 1600
        </Pill>
      </header>
      <div className="px-4 mt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "overview", label: "Обзор" },
            { value: "topics", label: "Темы" },
            { value: "errors", label: "Ошибки" },
            { value: "history", label: "История" },
          ]}
        />
      </div>
      <div className="px-4">
        {tab === "overview" && <Overview />}
        {tab === "topics" && <Topics />}
        {tab === "errors" && <Errors />}
        {tab === "history" && <History />}
      </div>
    </div>
  );
}

function useSatData() {
  return useLiveQuery(async () => {
    const [results, topics, errors, sessions] = await Promise.all([
      db().satResult.toArray(),
      db().satTopic.toArray(),
      db().errorJournal.toArray(),
      db().studySession.toArray(),
    ]);
    return {
      results: live(results).sort((a, b) => (a.date < b.date ? -1 : 1)),
      topics: live(topics).sort((a, b) => a.sortOrder - b.sortOrder),
      errors: live(errors).sort((a, b) => (a.date < b.date ? 1 : -1)),
      sessions: live(sessions).filter((s) => s.subject.startsWith("sat") && s.status !== "cancelled"),
    };
  }, []);
}

function Overview() {
  const data = useSatData();
  const settings = useSettings();
  const now = useNow(60_000);
  const [resultOpen, setResultOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  if (!data || now === null) return null;
  const best = bestSat(data.results);
  const last = latestSat(data.results);
  const attempted = data.sessions.reduce((s, x) => s + (x.questionsAttempted ?? 0), 0);
  const correct = data.sessions.reduce((s, x) => s + (x.questionsCorrect ?? 0), 0);
  const minutes = data.sessions.reduce((s, x) => s + sessionMinutes(x, now), 0);
  const learnedShare = data.topics.length ? data.topics.filter((t) => t.status === "learned").length / data.topics.length : 0;
  const examDays = settings?.satExamDate ? diffDays(dateKey(now), settings.satExamDate) : null;

  const milestoneDone = (key: string, target: number) => {
    if (key === "diagnostic") return data.results.length > 0;
    if (key === "foundation") return data.results.length > 0 && learnedShare >= 0.5;
    return !!best && best.total >= target;
  };

  return (
    <>
      <Card className="mt-4 p-5 relative overflow-hidden">
        <div className="absolute -left-16 -bottom-20 h-56 w-56 rounded-full bg-[#5B52FF] blur-3xl opacity-20" />
        <div className="relative flex items-center gap-5">
          <ProgressRing value={best ? best.total / 1600 : 0} size={128} stroke={11}>
            {best ? (
              <>
                <div className="text-[32px] font-bold tabular leading-none">{best.total}</div>
                <div className="text-[11px] text-muted mt-1">из 1600</div>
              </>
            ) : (
              <div className="text-[12px] text-muted px-4 leading-tight">Балл не определён</div>
            )}
          </ProgressRing>
          <div className="flex-1 min-w-0 grid gap-3">
            <ScoreBar label="Math" value={best?.math ?? null} />
            <ScoreBar label="Reading & Writing" value={best?.rw ?? null} />
          </div>
        </div>
        {!best && <p className="relative text-[14px] text-muted mt-4">Начальный балл не определён. Пройдите полный пробный тест в Bluebook и запишите результат — это и будет диагностика.</p>}
        {last && best && last.id !== best.id && <p className="relative text-[13px] text-muted mt-3">Последний: {last.total} ({formatDateShort(last.date)})</p>}
      </Card>

      <div className="grid grid-cols-2 gap-3 mt-3">
        <Button variant="primary" onClick={() => setResultOpen(true)}>
          <Plus size={18} /> Результат теста
        </Button>
        <Button onClick={() => setPracticeOpen(true)}>
          <Plus size={18} /> Тренировка
        </Button>
      </div>

      <SatPracticeSets />

      <Card className="mt-3 p-4 flex items-center gap-3" onClick={() => setDateOpen(true)}>
        <div className="h-10 w-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
          <CalendarDays size={20} />
        </div>
        <div className="flex-1">
          <div className="text-[12px] text-muted">Дата экзамена</div>
          <div className="font-semibold">{settings?.satExamDate ? formatDateLong(settings.satExamDate) + " " + settings.satExamDate.slice(0, 4) : "Не указана"}</div>
        </div>
        {examDays !== null && (
          <div className="text-right">
            <div className="text-[26px] font-bold tabular leading-none">{Math.max(0, examDays)}</div>
            <div className="text-[11px] text-muted">дней</div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-3 gap-3 mt-3">
        <Stat label="Решено" value={String(attempted)} />
        <Stat label="Точность" value={attempted ? `${Math.round((correct / attempted) * 100)}%` : "—"} />
        <Stat label="Время" value={formatMinutesHuman(minutes)} />
      </div>

      {data.results.length > 0 && (
        <>
          <SectionTitle>Динамика баллов</SectionTitle>
          <Card className="p-3 pt-5">
            <ScoreChart results={data.results} />
          </Card>
        </>
      )}

      <SectionTitle>Этапы</SectionTitle>
      <Card className="p-2">
        {SAT_MILESTONES.map((m, i) => {
          const done = milestoneDone(m.key, m.target);
          return (
            <div key={m.key} className="flex items-center gap-3 px-3 py-2.5">
              <div className={cn("h-7 w-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0", done ? "bg-success text-white" : "bg-card-2 text-muted hairline")}>
                {done ? <Check size={14} strokeWidth={3} /> : i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className={cn("text-[15px] font-medium", done && "text-muted")}>{m.title}</div>
                {m.hint && !done && <div className="text-[12px] text-faint">{m.hint}</div>}
              </div>
              {m.key === "1600" && <Flag size={16} className="text-accent" />}
            </div>
          );
        })}
      </Card>

      <SectionTitle>Официальные ресурсы</SectionTitle>
      <Card className="divide-y divide-[var(--line)]">
        {SAT_LINKS.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 active:bg-card-2">
            <div className="flex-1">
              <div className="font-medium">{l.title}</div>
              <div className="text-[12px] text-muted">{l.note}</div>
            </div>
            <ExternalLink size={16} className="text-muted" />
          </a>
        ))}
      </Card>

      <ResultSheet open={resultOpen} onClose={() => setResultOpen(false)} hasAny={data.results.length > 0} />
      <PracticeSheet open={practiceOpen} onClose={() => setPracticeOpen(false)} topics={data.topics} />
      <ExamDateSheet open={dateOpen} onClose={() => setDateOpen(false)} value={settings?.satExamDate ?? null} />
    </>
  );
}

function ScoreBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <div className="flex justify-between text-[13px]">
        <span className="text-muted">{label}</span>
        <span className="font-bold tabular">{value ?? "—"}/800</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-[var(--ring-track)] overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-[#A78BFA] to-[#3F33D6]" style={{ width: `${((value ?? 0) / 800) * 100}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="text-[19px] font-bold tabular mt-0.5 truncate">{value}</div>
    </Card>
  );
}

function ScoreChart({ results }: { results: SATResult[] }) {
  const rows = results.map((r) => ({ date: formatDateShort(r.date), total: r.total, math: r.math, rw: r.rw }));
  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ left: -18, right: 8, top: 4, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis domain={[400, 1600]} tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--text)" }} />
          <Line type="monotone" dataKey="total" name="Итог" stroke="#5B52FF" strokeWidth={3} dot={{ r: 4 }} />
          <Line type="monotone" dataKey="math" name="Math" stroke="#22D3EE" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="rw" name="R&W" stroke="#F472B6" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function ResultSheet({ open, onClose, hasAny }: { open: boolean; onClose: () => void; hasAny: boolean }) {
  const [date, setDate] = useState(dateKey(Date.now()));
  const [math, setMath] = useState("");
  const [rw, setRw] = useState("");
  const [kind, setKind] = useState<SATResult["kind"]>(hasAny ? "practice" : "diagnostic");
  const [source, setSource] = useState("Bluebook");
  const toast = useToast();
  const valid = (v: string) => /^\d+$/.test(v) && +v >= 200 && +v <= 800 && +v % 10 === 0;
  return (
    <Sheet open={open} onClose={onClose} title="Результат теста">
      <Segmented
        value={kind}
        onChange={setKind}
        className="mb-4"
        options={[
          { value: "diagnostic", label: "Диагностика" },
          { value: "practice", label: "Пробный" },
          { value: "official", label: "Официальный" },
        ]}
      />
      <Field label="Дата">
        <DateField title="Дата теста" value={date || null} max={new Date().toISOString().slice(0, 10)} clearable={false} onChange={(v) => setDate(v ?? "")} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Math (200–800)">
          <input inputMode="numeric" className="field tabular" value={math} onChange={(e) => setMath(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
        <Field label="R&W (200–800)">
          <input inputMode="numeric" className="field tabular" value={rw} onChange={(e) => setRw(e.target.value.replace(/\D/g, "").slice(0, 3))} />
        </Field>
      </div>
      <Field label="Источник">
        <input className="field" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Bluebook Practice Test 4" />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          if (!valid(math) || !valid(rw)) {
            toast({ text: "Баллы секций: 200–800, шаг 10", kind: "error" });
            return;
          }
          await put("satResult", { date, kind, math: +math, rw: +rw, total: +math + +rw, source: source || null, notes: null });
          toast({ text: `Записано: ${+math + +rw}`, kind: "success" });
          setMath("");
          setRw("");
          onClose();
        }}
      >
        Сохранить
      </Button>
    </Sheet>
  );
}

function PracticeSheet({ open, onClose, topics }: { open: boolean; onClose: () => void; topics: SATTopic[] }) {
  const [section, setSection] = useState<"math" | "rw">("math");
  const [topicId, setTopicId] = useState("");
  const [minutes, setMinutes] = useState("30");
  const [att, setAtt] = useState("");
  const [cor, setCor] = useState("");
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Тренировка SAT">
      <Segmented value={section} onChange={setSection} className="mb-4" options={[{ value: "math", label: "Math" }, { value: "rw", label: "Reading & Writing" }]} />
      <Field label="Тема (необязательно)">
        <SelectField
          title="Тема"
          value={topicId}
          onChange={setTopicId}
          options={[{ value: "", label: "Смешанная практика" }, ...topics.filter((t) => t.section === section).map((t) => ({ value: t.id, label: t.name, hint: t.domain }))]}
        />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Минут">
          <input inputMode="numeric" className="field tabular" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Заданий">
          <input inputMode="numeric" className="field tabular" value={att} onChange={(e) => setAtt(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Верно">
          <input inputMode="numeric" className="field tabular" value={cor} onChange={(e) => setCor(e.target.value.replace(/\D/g, ""))} />
        </Field>
      </div>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          const m = +minutes;
          if (!m || m > 600 || (cor && att && +cor > +att)) {
            toast({ text: "Проверьте значения", kind: "error" });
            return;
          }
          const topic = topics.find((t) => t.id === topicId);
          await logManualSession({
            subject: section === "math" ? "sat_math" : "sat_rw",
            title: topic ? topic.name : section === "math" ? "SAT Math практика" : "SAT R&W практика",
            minutes: m,
            date: dateKey(Date.now()),
            questionsAttempted: att ? +att : null,
            questionsCorrect: cor ? +cor : null,
            topicId: topicId || null,
          });
          toast({ text: "Тренировка записана", kind: "success" });
          setAtt("");
          setCor("");
          onClose();
        }}
      >
        Сохранить
      </Button>
    </Sheet>
  );
}

function ExamDateSheet({ open, onClose, value }: { open: boolean; onClose: () => void; value: string | null }) {
  const [d, setD] = useState(value ?? "");
  return (
    <Sheet open={open} onClose={onClose} title="Дата экзамена SAT">
      <Field label="Дата" hint="Актуальные даты — на satsuite.collegeboard.org">
        <DateField title="Дата экзамена SAT" value={d || null} min={new Date().toISOString().slice(0, 10)} onChange={(v) => setD(v ?? "")} />
      </Field>
      <div className="flex gap-2">
        <Button
          className="flex-1"
          onClick={async () => {
            await updateSettings({ satExamDate: null });
            onClose();
          }}
        >
          Очистить
        </Button>
        <Button
          variant="primary"
          className="flex-1"
          onClick={async () => {
            await updateSettings({ satExamDate: d || null });
            onClose();
          }}
        >
          Сохранить
        </Button>
      </div>
    </Sheet>
  );
}

function Topics() {
  const data = useSatData();
  const stats = useMemo(() => {
    const m = new Map<string, { att: number; cor: number; errors: number }>();
    if (!data) return m;
    for (const s of data.sessions) {
      if (!s.topicId) continue;
      const r = m.get(s.topicId) ?? { att: 0, cor: 0, errors: 0 };
      r.att += s.questionsAttempted ?? 0;
      r.cor += s.questionsCorrect ?? 0;
      m.set(s.topicId, r);
    }
    for (const e of data.errors) {
      if (!e.topicId) continue;
      const r = m.get(e.topicId) ?? { att: 0, cor: 0, errors: 0 };
      r.errors += 1;
      m.set(e.topicId, r);
    }
    return m;
  }, [data]);
  if (!data) return null;

  const scored = data.topics
    .map((t) => {
      const s = stats.get(t.id);
      const acc = s && s.att >= 5 ? s.cor / s.att : null;
      return { t, acc, errors: s?.errors ?? 0 };
    })
    .filter((x) => x.acc !== null || x.errors > 0 || x.t.mastery > 0);
  const weak = [...scored].sort((a, b) => (a.acc ?? 1) - (b.acc ?? 1) || b.errors - a.errors || a.t.mastery - b.t.mastery).slice(0, 3);
  const strong = [...scored].filter((x) => (x.acc ?? 0) >= 0.85 || x.t.mastery >= 4).sort((a, b) => (b.acc ?? 0) - (a.acc ?? 0)).slice(0, 3);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 mt-4">
        <Card className="p-3.5">
          <div className="text-[12px] font-semibold text-danger uppercase tracking-wider">Слабые</div>
          {weak.length ? weak.map((w) => <div key={w.t.id} className="text-[13px] mt-1.5 leading-snug">{w.t.name}</div>) : <div className="text-[13px] text-muted mt-1.5">Недостаточно данных</div>}
        </Card>
        <Card className="p-3.5">
          <div className="text-[12px] font-semibold text-success uppercase tracking-wider">Сильные</div>
          {strong.length ? strong.map((w) => <div key={w.t.id} className="text-[13px] mt-1.5 leading-snug">{w.t.name}</div>) : <div className="text-[13px] text-muted mt-1.5">Недостаточно данных</div>}
        </Card>
      </div>
      <p className="text-[12px] text-faint mt-2 px-1">Рассчитывается по точности тренировок (от 5 заданий), журналу ошибок и вашей самооценке.</p>
      {(["math", "rw"] as const).map((sec) => (
        <div key={sec}>
          <SectionTitle>{sec === "math" ? "Mathematics" : "Reading & Writing"}</SectionTitle>
          <Card className="divide-y divide-[var(--line)]">
            {data.topics
              .filter((t) => t.section === sec)
              .map((t) => {
                const s = stats.get(t.id);
                return (
                  <div key={t.id} className="px-4 py-3">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium leading-snug">{t.name}</div>
                        <div className="text-[11px] text-faint">
                          {t.domain}
                          {s && s.att > 0 ? ` · ${Math.round((s.cor / s.att) * 100)}% из ${s.att}` : ""}
                          {s?.errors ? ` · ошибок: ${s.errors}` : ""}
                        </div>
                      </div>
                      <button
                        onClick={() => patch("satTopic", t.id, { status: t.status === "not_started" ? "learning" : t.status === "learning" ? "learned" : "not_started" })}
                        className={cn(
                          "text-[11px] font-semibold px-2.5 h-7 rounded-full shrink-0",
                          t.status === "learned" ? "bg-success/15 text-success" : t.status === "learning" ? "bg-accent-soft text-accent" : "bg-card-2 text-muted",
                        )}
                      >
                        {t.status === "learned" ? "Изучено" : t.status === "learning" ? "Изучаю" : "Не начато"}
                      </button>
                    </div>
                    <div className="flex gap-1 mt-2" aria-label="Самооценка">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} aria-label={`Уверенность ${n}`} onClick={() => patch("satTopic", t.id, { mastery: t.mastery === n ? 0 : n })} className={cn("h-1.5 flex-1 rounded-full", n <= t.mastery ? "bg-accent" : "bg-[var(--ring-track)]")} />
                      ))}
                    </div>
                  </div>
                );
              })}
          </Card>
        </div>
      ))}
    </>
  );
}

function Errors() {
  return (
    <>
      <ErrorJournal only={(e) => e.section === "math" || e.section === "rw" || e.subject === "math"} />
      <Link href="/study/errors" className="block text-center text-[13px] text-accent font-semibold mt-4">
        Журнал ошибок всех предметов →
      </Link>
    </>
  );
}

function History() {
  const data = useSatData();
  const now = useNow(60_000);
  if (!data || now === null) return null;
  const sessions = [...data.sessions].sort((a, b) => b.startedAt - a.startedAt);
  return (
    <>
      <SectionTitle>Результаты тестов</SectionTitle>
      {data.results.length === 0 ? (
        <Card className="p-4 text-muted text-[14px]">Результатов пока нет.</Card>
      ) : (
        <Card className="divide-y divide-[var(--line)]">
          {[...data.results].reverse().map((r) => (
            <div key={r.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1">
                <div className="font-semibold tabular">
                  {r.total} <span className="text-muted text-[13px] font-normal">· M {r.math} · RW {r.rw}</span>
                </div>
                <div className="text-[12px] text-muted">
                  {formatDateShort(r.date)} · {r.kind === "diagnostic" ? "Диагностика" : r.kind === "official" ? "Официальный" : "Пробный"}
                  {r.source ? ` · ${r.source}` : ""}
                </div>
              </div>
              <button aria-label="Удалить" onClick={() => remove("satResult", [r.id])} className="text-faint">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </Card>
      )}
      <SectionTitle>Тренировки</SectionTitle>
      {sessions.length === 0 ? (
        <Card className="p-4 text-muted text-[14px]">Тренировок пока нет.</Card>
      ) : (
        <Card className="divide-y divide-[var(--line)]">
          {sessions.slice(0, 100).map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{s.title}</div>
                <div className="text-[12px] text-muted">
                  {formatDateShort(s.date)} · {formatMinutesHuman(sessionMinutes(s, now))}
                  {s.questionsAttempted ? ` · ${s.questionsCorrect ?? 0}/${s.questionsAttempted}` : ""}
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}

/** Внутренние тренировочные наборы в стиле SAT (оригинальные задания приложения, не College Board). */
function SatPracticeSets() {
  const attempts = useLiveQuery(async () => live(await db().assessmentAttempt.where("assessmentId").anyOf("math-sat-practice", "en-sat-rw").toArray()), []);
  const sets = [
    { id: "math-sat-practice", title: "SAT Math", note: "Все 4 домена, Desmos разрешён" },
    { id: "en-sat-rw", title: "SAT Reading & Writing", note: "Короткие тексты, грамматика, лексика" },
  ];
  return (
    <>
      <SectionTitle>Тренировочные наборы в приложении</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {sets.map((st) => {
          const mine = (attempts ?? []).filter((a) => a.assessmentId === st.id).sort((a, b) => b.finishedAt - a.finishedAt);
          return (
            <Link key={st.id} href={`/study/exam?id=${st.id}`}>
              <Card className="p-4 h-full">
                <Target size={20} className="text-accent" />
                <div className="font-bold mt-2">{st.title}</div>
                <div className="text-[12px] text-muted">{st.note}</div>
                <div className="text-[12px] mt-2 font-semibold">{mine.length ? `Последний: ${mine[0].scorePct}% · попыток ${mine.length}` : "Ещё не решали"}</div>
              </Card>
            </Link>
          );
        })}
      </div>
      <p className="text-[12px] text-faint mt-2 px-1">Процент верных ответов в наборе — не балл SAT. Балл 200–800 даёт только официальный практический тест (Bluebook).</p>
    </>
  );
}
