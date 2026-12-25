"use client";
import { Lori, moodForScore } from "@/components/Lori";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { Button, Card, Pill, SectionTitle, Segmented, cn } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Rich } from "@/components/edu/Rich";
import { Notice, fmtDuration, useCatalog, useLang } from "@/components/ort/common";
import { db } from "@/lib/client/db";
import { getAttemptRemote, tr, type AttemptMeta } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";
import type { PublicPassage } from "@/lib/ort/types";

export default function Page() {
  return (
    <Suspense>
      <ResultPage />
    </Suspense>
  );
}

function ResultPage() {
  const id = useSearchParams().get("id") ?? "";
  const lang = useLang();
  const { catalog } = useCatalog();
  const [data, setData] = useState<{ attempt: AttemptMeta; passages: PublicPassage[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "wrong">("wrong");

  useEffect(() => {
    getAttemptRemote(id).then(
      (r) => setData({ attempt: r.attempt, passages: r.passages }),
      async (e: Error) => {
        const local = await db().ortAttempt.get(id);
        if (local?.status === "finished") setData({ attempt: { ...(local as unknown as AttemptMeta), title: null, parts: [], verified: false, sourceNote: "", shortened: false }, passages: [] });
        else setError(e.message);
      },
    );
  }, [id]);

  if (error) return <div><BackHeader title={t(lang, "result")} href="/ort" /><div className="px-4 mt-4"><Notice tone="warn">{error}</Notice></div></div>;
  if (!data) return <div><BackHeader title={t(lang, "result")} href="/ort" /><div className="px-5 mt-4 text-muted">{t(lang, "loading")}</div></div>;
  const a = data.attempt;
  if (a.status !== "finished" || !a.report) return <div><BackHeader title={t(lang, "result")} href="/ort" /><div className="px-4 mt-4"><Notice>{lang === "ky" ? "Тест азырынча бүтө элек." : "Тест ещё не завершён."}</Notice><Link href={`/ort/test?id=${a.testId}`} className="block mt-3"><Button variant="primary" className="w-full">{t(lang, "continue")}</Button></Link></div></div>;
  const r = a.report;
  const topicTitle = (tid: string) => {
    const x = catalog?.topics.find((y) => y.id === tid) ?? r.topics.find((y) => y.id === tid);
    return x ? tr(lang, x) : tid;
  };
  const passageById = new Map(data.passages.map((p) => [p.id, p]));
  const review = (a.review ?? []).filter((x) => filter === "all" || !x.ok);
  const title = a.title ? (lang === "ky" ? a.title.ky : a.title.ru) : t(lang, "result");

  return (
    <div className="pb-10">
      <BackHeader title={title} sub={t(lang, "result")} href="/ort" />
      <div className="px-4 mt-3 grid gap-3">
        <Card className="p-4 flex items-center gap-4">
          <div className="flex flex-col items-center shrink-0">
            <Lori mood={(a.total ?? 0) > 0 ? moodForScore(r.pct) : "happy"} size={70} bodyOnly />
            <div className="text-[20px] font-extrabold mt-1">{r.pct}%</div>
          </div>
          <div className="min-w-0">
            <div className="text-[17px] font-bold">{a.correct}/{a.total}</div>
            <div className="text-[13px] text-muted">{fmtDuration(r.timeSpentSec, lang)} · {t(lang, "noAnswer")}: {r.unanswered}</div>
            {a.kind === "diagnostic" && <div className="text-[11px] text-faint mt-1">{t(lang, "diagnosticNote")}</div>}
            {a.kind.startsWith("mock") && !a.verified && <Pill color="#F59E0B" className="mt-1">{t(lang, "unverified")}</Pill>}
          </div>
        </Card>
        <Notice>{lang === "ky" ? "Бул пайыз — туура жооптордун үлүшү, ЖРТнын расмий упайы эмес." : "Процент — доля верных ответов, это не официальный балл ОРТ."}</Notice>

        {r.sections.length > 0 && (
          <>
            <SectionTitle>{t(lang, "sections")}</SectionTitle>
            <Card className="p-4 grid gap-3 -mt-1">
              {r.sections.map((s) => (
                <div key={s.id}>
                  <div className="flex justify-between text-[14px]"><span>{tr(lang, s)}</span><span className="font-semibold tabular-nums">{s.correct}/{s.total} · {s.pct}%</span></div>
                  <div className="h-2 rounded-full bg-card-2 mt-1.5 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: s.pct >= 80 ? "#10B981" : s.pct >= 50 ? "#F59E0B" : "#F87171" }} /></div>
                </div>
              ))}
            </Card>
          </>
        )}

        {!!r.recommendations.length && (
          <>
            <SectionTitle>{t(lang, "recommendations")}</SectionTitle>
            <Card className="p-4 grid gap-2 -mt-1">
              {r.recommendations.map((x, k) => <div key={k} className="text-[14px] flex gap-2"><span className="text-accent font-bold">{k + 1}.</span><span>{x[lang]}</span></div>)}
            </Card>
          </>
        )}

        <div className="grid grid-cols-1 gap-3">
          <TopicList title={t(lang, "priority")} ids={r.priority} color="#F87171" titleOf={topicTitle} report={r} />
          <TopicList title={t(lang, "strengths")} ids={r.strengths} color="#10B981" titleOf={topicTitle} report={r} />
        </div>

        <SectionTitle>{t(lang, "topics")}</SectionTitle>
        <Card className="p-1 -mt-1">
          {[...r.topics].sort((x, y) => x.pct - y.pct).map((x) => (
            <Link key={x.id} href={`/ort/topic?id=${x.id}`} className="flex justify-between gap-2 p-3 text-[14px]">
              <span className="truncate">{topicTitle(x.id)}</span>
              <span className={cn("font-semibold tabular-nums shrink-0", x.pct >= 80 ? "text-success" : x.pct < 50 ? "text-danger" : "text-[#F59E0B]")}>{x.correct}/{x.total}</span>
            </Link>
          ))}
        </Card>

        <SectionTitle>{t(lang, "review")}</SectionTitle>
        <Segmented value={filter} onChange={setFilter} options={[{ value: "wrong", label: lang === "ky" ? "Каталар" : "Ошибки" }, { value: "all", label: lang === "ky" ? "Баары" : "Все" }]} />
        {!review.length && <div className="text-[14px] text-muted px-1">{lang === "ky" ? "Ката жок!" : "Ошибок нет!"}</div>}
        {review.map((x) => {
          const idx = (a.review ?? []).indexOf(x) + 1;
          const p = x.passageId ? passageById.get(x.passageId) : null;
          return (
            <Card key={x.q} className="p-4">
              <div className="flex items-center gap-2 text-[12px] text-muted mb-2">
                {x.ok ? <CheckCircle2 size={16} className="text-success" /> : x.chosen === null ? <Circle size={16} /> : <XCircle size={16} className="text-danger" />}
                №{idx} · {topicTitle(x.topicId)}
              </div>
              {p && <details className="mb-2 text-[13px]"><summary className="text-accent font-semibold">{p.title || "Текст"}</summary><div className="mt-2 grid gap-2">{p.text.split(/\n{2,}/).map((s, k) => <p key={k}>{s}</p>)}</div></details>}
              <div className="text-[15px] grid gap-2">{x.stem.split(/\n{2,}/).map((s, k) => <Rich key={k} as="p" text={s} />)}</div>
              <div className="grid gap-1.5 mt-3">
                {x.options.map((o, k) => (
                  <div key={k} className={cn("rounded-xl px-3 py-2 text-[14px] hairline", k === x.correct ? "bg-success/15 border-success/50" : k === x.chosen ? "bg-danger/15 border-danger/50" : "bg-card-2")}>
                    <span className="font-semibold mr-2 text-muted">{String.fromCharCode(1040 + k)}</span>
                    <Rich text={o} />
                  </div>
                ))}
              </div>
              <div className="text-[13px] mt-3"><span className="text-muted">{t(lang, "yourAnswer")}: </span>{x.chosen === null ? t(lang, "noAnswer") : String.fromCharCode(1040 + x.chosen)}</div>
              <Rich as="div" className="text-[14px] mt-2 rounded-xl bg-accent-soft p-3" text={x.explanation} />
            </Card>
          );
        })}
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Link href="/ort/route"><Button className="w-full">{t(lang, "route")}</Button></Link>
          <Link href="/study/errors"><Button className="w-full">{t(lang, "errors")}</Button></Link>
        </div>
      </div>
    </div>
  );
}

function TopicList({ title, ids, color, titleOf, report }: { title: string; ids: string[]; color: string; titleOf: (id: string) => string; report: NonNullable<AttemptMeta["report"]> }) {
  if (!ids.length) return null;
  return (
    <Card className="p-4">
      <div className="text-[13px] font-semibold mb-2" style={{ color }}>{title}</div>
      {ids.map((id) => {
        const x = report.topics.find((y) => y.id === id);
        return (
          <Link key={id} href={`/ort/topic?id=${id}`} className="flex justify-between text-[14px] py-1">
            <span className="truncate">{titleOf(id)}</span>
            {x && <span className="tabular-nums text-muted shrink-0">{x.correct}/{x.total}</span>}
          </Link>
        );
      })}
    </Card>
  );
}
