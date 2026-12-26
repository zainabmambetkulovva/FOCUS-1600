"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Lock, Trophy } from "lucide-react";
import { Card, ProgressRing, SectionTitle, cn } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { cppLevel, cppPlanPercent } from "@/lib/metrics";
import { CPP_LEVELS } from "@/lib/cpp-curriculum";

export default function CppRoadmap() {
  const data = useLiveQuery(async () => {
    const [topics, progress] = await Promise.all([db().cppTopic.toArray(), db().cppProgress.toArray()]);
    const t = live(topics).sort((a, b) => a.sortOrder - b.sortOrder);
    const p = new Map(live(progress).map((x) => [x.topicId, x]));
    return { topics: t, progress: p, list: live(progress) };
  }, []);
  if (!data) return null;
  const pct = cppPlanPercent(data.list, data.topics.length);
  const passedOrders = new Set(data.topics.filter((t) => data.progress.get(t.id)?.status === "passed").map((t) => t.sortOrder));
  const { level, next } = cppLevel(passedOrders);
  const nextIdx = data.topics.findIndex((t) => data.progress.get(t.id)?.status !== "passed");

  return (
    <div>
      <header className="safe-top px-4 pt-2 pb-2 sticky top-0 z-20 glass flex items-center gap-2">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center" aria-label="Назад">
          <ChevronLeft size={18} />
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight">C++</h1>
      </header>

      <div className="px-4 mt-4 grid grid-cols-2 gap-3">
        <Card className="p-4 flex flex-col items-center">
          <ProgressRing value={pct / 100} size={104} stroke={9} gradient={["#818CF8", "#4F46E5"]}>
            <div className="text-[24px] font-bold tabular">{pct}%</div>
          </ProgressRing>
          <div className="text-[13px] font-semibold mt-2">Учебный план</div>
          <div className="text-[11px] text-muted text-center">{passedOrders.size} из {data.topics.length} тем подтверждено</div>
        </Card>
        <Card className="p-4">
          <Trophy size={20} className="text-warning" />
          <div className="text-[12px] text-muted mt-2">Уровень знаний</div>
          <div className="text-[22px] font-bold leading-tight">{level.title}</div>
          <div className="text-[12px] text-muted mt-1 leading-snug">{level.desc}</div>
          {next && <div className="text-[11px] text-accent mt-2">Далее: {next.title} — темы 1–{next.need}</div>}
        </Card>
      </div>
      <p className="px-5 mt-2 text-[12px] text-faint">
        Процент плана растёт только после теста (≥ 80%) и подтверждённой практики. Уровень знаний — отдельная шкала; реальный профессиональный уровень подтверждают проекты, код-ревью и опыт работы.
      </p>

      <div className="px-4">
        <SectionTitle>Шкала уровней</SectionTitle>
        <div className="flex gap-1.5">
          {CPP_LEVELS.slice(1).map((l) => (
            <div key={l.key} className="flex-1">
              <div className={cn("h-1.5 rounded-full", CPP_LEVELS.indexOf(level) >= CPP_LEVELS.indexOf(l) ? "bg-accent" : "bg-[var(--ring-track)]")} />
              <div className="text-[10px] text-muted mt-1 text-center">{l.title}</div>
            </div>
          ))}
        </div>

        <SectionTitle>Дорожная карта</SectionTitle>
        <ol className="relative">
          {data.topics.map((t, i) => {
            const p = data.progress.get(t.id);
            const st = p?.status ?? "not_started";
            const isNext = i === nextIdx;
            return (
              <motion.li key={t.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.015, 0.3) }} className="relative flex gap-3">
                <div className="flex flex-col items-center w-9 shrink-0">
                  <div
                    className={cn(
                      "h-9 w-9 rounded-full flex items-center justify-center text-[13px] font-bold z-10",
                      st === "passed" ? "bg-gradient-to-br from-[#5B52FF] to-[#3F33D6] text-white" : st === "learning" ? "bg-accent-soft text-accent ring-2 ring-accent" : "bg-card text-muted hairline",
                    )}
                  >
                    {st === "passed" ? <Check size={16} strokeWidth={3} /> : t.sortOrder}
                  </div>
                  {i < data.topics.length - 1 && <div className={cn("w-[2px] flex-1 my-1 rounded-full", st === "passed" ? "bg-accent" : "bg-[var(--line-strong)]")} />}
                </div>
                <Link href={`/study/cpp/${t.slug}`} className="flex-1 min-w-0 mb-3">
                  <Card className={cn("p-3.5 flex items-center gap-2", isNext && "glow")}>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{t.title}</div>
                      <div className="text-[12px] text-muted">
                        {st === "passed"
                          ? p?.source === "initial"
                            ? "Начальный уровень"
                            : `Подтверждено · тест ${p?.testScore ?? "—"}%`
                          : st === "learning"
                            ? "В процессе"
                            : isNext
                              ? "Следующая тема"
                              : "Не начато"}
                      </div>
                    </div>
                    {st === "not_started" && !isNext ? <Lock size={14} className="text-faint" /> : <ChevronRight size={16} className="text-muted" />}
                  </Card>
                </Link>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
