"use client";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Clock, Flag, LayoutGrid, ScrollText } from "lucide-react";
import { Button, ConfirmSheet, Pill, Segmented, Sheet, cn } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Rich } from "@/components/edu/Rich";
import { Notice, fmtClock, useCatalog, useLang, useProfile } from "@/components/ort/common";
import { saveTestAnswers, startTest, submitTest, tr, type AttemptPayload } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";
import type { OrtAnswer, OrtLang, UiLang } from "@/lib/ort/types";

export default function Page() {
  return (
    <Suspense>
      <TestPage />
    </Suspense>
  );
}

const draftKey = (attemptId: string) => `ort:draft:${attemptId}`;

function TestPage() {
  const testId = useSearchParams().get("id") ?? "";
  const lang = useLang();
  const profile = useProfile();
  const { catalog } = useCatalog();
  const info = catalog?.tests.find((x) => x.id === testId);
  const [taskLang, setTaskLang] = useState<OrtLang | null>(null);
  const [payload, setPayload] = useState<AttemptPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chosenLang: OrtLang = taskLang ?? profile?.taskLang ?? "ru";
  const isTopic = testId.startsWith("topic-") || testId.startsWith("section-");

  const begin = async () => {
    setBusy(true);
    setError(null);
    try {
      setPayload(await startTest(testId, chosenLang));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (payload) return <Runner payload={payload} lang={lang} />;

  const title = info ? tr(lang, info) : isTopic ? (testId.startsWith("topic-") ? t(lang, "topicTest") : t(lang, "sectionTest")) : testId;
  const desc = info ? (lang === "ky" ? info.descriptionKy : info.descriptionRu) : "";
  return (
    <div className="pb-8">
      <BackHeader title={title} sub={t(lang, "tests")} href="/ort" />
      <div className="px-4 mt-3 grid gap-3">
        {desc && <p className="text-[14px] text-muted px-1">{desc}</p>}
        {info && (
          <div className="flex gap-2 flex-wrap">
            <Pill color="#5B52FF">{info.count} {t(lang, "questions")}</Pill>
            {info.minutes && <Pill color="#22D3EE">{info.minutes} {t(lang, "min")}</Pill>}
            {info.kind.startsWith("mock") && <Pill color={info.verified ? "#10B981" : "#F59E0B"}>{info.verified ? t(lang, "verified") : t(lang, "unverified")}</Pill>}
          </div>
        )}
        {info && info.parts.length > 1 && (
          <div className="rounded-2xl bg-card hairline p-3 text-[14px] grid gap-1">
            {info.parts.map((p, i) => (
              <div key={i} className="flex justify-between gap-2">
                <span>{tr(lang, p)}</span>
                <span className="text-muted shrink-0">{p.count}{p.minutes ? ` · ${p.minutes} ${t(lang, "min")}` : ""}</span>
              </div>
            ))}
          </div>
        )}
        {info?.sourceNote && <div className="text-[12px] text-faint px-1">{t(lang, "source")}: {info.sourceNote}</div>}
        <div>
          <div className="text-[13px] text-muted mb-1.5 px-1">{t(lang, "langTask")}</div>
          <Segmented value={chosenLang} onChange={(v) => setTaskLang(v)} options={[{ value: "ru", label: "Русский" }, { value: "ky", label: "Кыргызча" }]} />
          <div className="text-[12px] text-faint mt-1 px-1">{lang === "ky" ? "Мамлекеттик тил, англис тили жана адабият тесттери өз тилинде берилет." : "Тесты по гос. языку, английскому и литературе идут на языке предмета."}</div>
        </div>
        <Notice>{t(lang, "needInternet")} {lang === "ky" ? "Жооптор автоматтык түрдө сакталат; убакыт бүткөндө тест өзү бүтөт." : "Ответы сохраняются автоматически; когда время выйдет, тест завершится сам."}</Notice>
        {error && <Notice tone="warn">{error}</Notice>}
        <Button variant="primary" size="lg" disabled={busy} onClick={begin}>{busy ? t(lang, "loading") : t(lang, "start")}</Button>
      </div>
    </div>
  );
}

function Runner({ payload, lang }: { payload: AttemptPayload; lang: UiLang }) {
  const router = useRouter();
  const { attempt, passages } = payload;
  const questions = useMemo(() => payload.questions ?? [], [payload.questions]);
  const passageById = useMemo(() => new Map(passages.map((p) => [p.id, p])), [passages]);
  const [answers, setAnswers] = useState<Map<string, OrtAnswer>>(() => {
    const m = new Map(attempt.answers.map((a) => [a.q, a]));
    try {
      const raw = localStorage.getItem(draftKey(attempt.id));
      if (raw) for (const a of JSON.parse(raw) as OrtAnswer[]) m.set(a.q, { ...m.get(a.q), ...a });
    } catch {
      /* черновик повреждён — используем ответы сервера */
    }
    return m;
  });
  const [i, setI] = useState(() => Math.max(0, questions.findIndex((q) => !answers.get(q.id) || answers.get(q.id)!.a === null)));
  const [nav, setNav] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [showPassage, setShowPassage] = useState(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "offline">("idle");
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const shownAt = useRef(Date.now());
  const dirty = useRef(false);
  const submittedRef = useRef(false);

  const list = useCallback(() => questions.map((q) => answers.get(q.id)).filter((a): a is OrtAnswer => !!a), [answers, questions]);

  // Черновик на устройстве + автосохранение на сервере.
  useEffect(() => {
    try {
      localStorage.setItem(draftKey(attempt.id), JSON.stringify(list()));
    } catch {
      /* без черновика */
    }
    if (!dirty.current) return;
    const h = setTimeout(async () => {
      setStatus("saving");
      try {
        await saveTestAnswers(attempt.id, list());
        dirty.current = false;
        setStatus("saved");
      } catch {
        setStatus("offline");
      }
    }, 1200);
    return () => clearTimeout(h);
  }, [answers, attempt.id, list]);

  useEffect(() => {
    const h = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(h);
  }, []);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      const res = await submitTest(attempt.id, list());
      localStorage.removeItem(draftKey(attempt.id));
      router.replace(`/ort/result?id=${res.attempt.id}`);
    } catch (e) {
      submittedRef.current = false;
      setSubmitting(false);
      setStatus("offline");
      alert(e instanceof Error ? e.message : String(e));
    }
  }, [attempt.id, list, router]);

  const left = attempt.deadlineAt ? attempt.deadlineAt - now : null;
  useEffect(() => {
    if (left !== null && left <= 0) void submit();
  }, [left, submit]);

  if (!questions.length) return <div className="p-6"><Notice tone="warn">{lang === "ky" ? "Тапшырмалар жүктөлгөн жок." : "Задания не загружены."}</Notice></div>;

  const q = questions[i];
  const ans = answers.get(q.id);
  const passage = q.passageId ? passageById.get(q.passageId) : null;
  const partIdx = (() => {
    let acc = 0;
    for (const [k, p] of attempt.parts.entries()) {
      acc += p.count;
      if (i < acc) return k;
    }
    return 0;
  })();
  const part = attempt.parts[partIdx];
  const unanswered = questions.filter((x) => answers.get(x.id)?.a == null).length;

  const update = (patch: Partial<OrtAnswer>) => {
    dirty.current = true;
    setAnswers((prev) => {
      const m = new Map(prev);
      const cur = m.get(q.id) ?? { q: q.id, a: null };
      m.set(q.id, { ...cur, ...patch });
      return m;
    });
  };
  const go = (to: number) => {
    // Время на задание (приблизительно) — для статистики темпа.
    const spent = Math.round((Date.now() - shownAt.current) / 1000);
    if (spent > 0) update({ t: Math.min(36_000, (ans?.t ?? 0) + spent) });
    shownAt.current = Date.now();
    setI(Math.max(0, Math.min(questions.length - 1, to)));
    setNav(false);
  };

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="safe-top px-4 pt-2 pb-2 flex items-center gap-2 sticky top-0 z-20 glass">
        <button className="h-9 px-3 rounded-full bg-card hairline flex items-center gap-1.5 text-[13px] font-semibold" onClick={() => setNav(true)}>
          <LayoutGrid size={15} /> {i + 1}/{questions.length}
        </button>
        <div className="flex-1 min-w-0 text-[12px] text-muted truncate">{part ? tr(lang, part) : ""}</div>
        <span className="text-[11px] text-faint">{status === "saving" ? "…" : status === "saved" ? t(lang, "saved") : status === "offline" ? "offline" : ""}</span>
        {left !== null && (
          <span className={cn("h-9 px-3 rounded-full flex items-center gap-1.5 text-[14px] font-bold tabular-nums", left < 5 * 60_000 ? "bg-danger/15 text-danger" : "bg-card hairline")}>
            <Clock size={15} /> {fmtClock(left)}
          </span>
        )}
      </header>

      <main className="flex-1 px-4 pb-32">
        {passage && (
          <div className="rounded-2xl bg-card hairline mt-2">
            <button className="w-full flex items-center gap-2 p-3 text-[13px] font-semibold text-accent" onClick={() => setShowPassage((v) => !v)}>
              <ScrollText size={15} /> {passage.title || (lang === "ky" ? "Текст" : "Текст")} {showPassage ? "▴" : "▾"}
            </button>
            {showPassage && (
              <div className="px-3 pb-3 grid gap-2 text-[14px] leading-relaxed max-h-[45dvh] overflow-y-auto">
                {passage.text.split(/\n{2,}/).map((p, k) => <p key={k}>{p}</p>)}
              </div>
            )}
          </div>
        )}
        <div className="mt-3 text-[16px] leading-relaxed grid gap-2">
          {q.stem.split(/\n{2,}/).map((p, k) => <Rich key={k} as="p" text={p} />)}
        </div>
        <div className="grid gap-2 mt-4">
          {q.options.map((o, k) => (
            <button
              key={k}
              onClick={() => update({ a: ans?.a === k ? null : k })}
              className={cn("text-left rounded-2xl px-4 py-3 text-[15px] hairline flex gap-3 items-start transition-colors", ans?.a === k ? "bg-accent-soft border-accent/60" : "bg-card")}
            >
              <span className={cn("h-6 w-6 rounded-full text-[12px] font-bold flex items-center justify-center shrink-0", ans?.a === k ? "bg-accent text-white" : "bg-card-2 text-muted")}>{String.fromCharCode(1040 + k)}</span>
              <Rich text={o} />
            </button>
          ))}
        </div>
        <button onClick={() => update({ f: !ans?.f })} className={cn("mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold", ans?.f ? "text-[#F59E0B]" : "text-muted")}>
          <Flag size={15} /> {t(lang, "flag")}
        </button>
      </main>

      <footer className="fixed bottom-0 inset-x-0 z-20 glass pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        {/* та же ширина, что и у колонки с заданием */}
        <div className="mx-auto w-full max-w-lg lg:max-w-4xl px-4 flex gap-2">
        <Button className="w-14" onClick={() => go(i - 1)} disabled={i === 0} ariaLabel={t(lang, "prev")}><ChevronLeft size={18} /></Button>
        {i < questions.length - 1 ? (
          <Button variant="primary" className="flex-1" onClick={() => go(i + 1)}>{t(lang, "next")} <ChevronRight size={18} /></Button>
        ) : (
          <Button variant="primary" className="flex-1" onClick={() => setConfirm(true)} disabled={submitting}>{t(lang, "finish")}</Button>
        )}
        </div>
      </footer>

      <Sheet open={nav} onClose={() => setNav(false)} title={`${questions.length} ${t(lang, "questions")}`}>
        {attempt.parts.map((p, k) => {
          const from = attempt.parts.slice(0, k).reduce((s, x) => s + x.count, 0);
          return (
            <div key={k} className="mb-4">
              <div className="text-[13px] text-muted mb-2">{tr(lang, p)}{p.minutes ? ` · ${lang === "ky" ? "сунушталган" : "рекомендуется"} ${p.minutes} ${t(lang, "min")}` : ""}</div>
              <div className="grid grid-cols-8 gap-1.5">
                {questions.slice(from, from + p.count).map((x, j) => {
                  const a = answers.get(x.id);
                  const idx = from + j;
                  return (
                    <button key={x.id} onClick={() => go(idx)} className={cn("h-9 rounded-xl text-[13px] font-semibold relative", idx === i ? "ring-2 ring-accent" : "", a?.a != null ? "bg-accent text-white" : "bg-card-2 text-muted")}>
                      {idx + 1}
                      {a?.f && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        <Button variant="primary" className="w-full" onClick={() => { setNav(false); setConfirm(true); }}>{t(lang, "finish")}</Button>
      </Sheet>

      <ConfirmSheet open={confirm} onClose={() => setConfirm(false)} title={t(lang, "finish")} text={`${t(lang, "confirmFinish")} ${unanswered}.`} confirmLabel={t(lang, "finish")} onConfirm={submit} />
    </div>
  );
}
