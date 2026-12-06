"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpenText, ChevronRight, Code2, Languages, Timer } from "lucide-react";
import { Card, PageHeader, ProgressRing } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { bestSat, cppPlanPercent } from "@/lib/metrics";
import { useNow } from "@/lib/client/hooks";

export default function StudyHub() {
  const now = useNow(60_000);
  const data = useLiveQuery(async () => {
    const [sat, cppP, cppT, words] = await Promise.all([
      db().satResult.toArray(),
      db().cppProgress.toArray(),
      db().cppTopic.count(),
      db().vocabularyWord.toArray(),
    ]);
    const lw = live(words);
    return {
      best: bestSat(live(sat)),
      cpp: cppPlanPercent(live(cppP), cppT),
      due: now ? lw.filter((w) => w.dueAt <= now).length : 0,
      words: lw.length,
      learned: lw.filter((w) => w.learnedAt).length,
    };
  }, [now]);

  return (
    <div>
      <PageHeader title="Обучение" subtitle="SAT 1600 · Senior C++" />
      <div className="px-4 grid gap-3 mt-3">
        <Link href="/study/sat">
          <Card className="p-5 flex items-center gap-4 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#8B5CF6] blur-3xl opacity-25" />
            <ProgressRing value={data?.best ? data.best.total / 1600 : 0} size={88} stroke={8}>
              <div className="text-[18px] font-bold tabular">{data?.best ? data.best.total : "—"}</div>
            </ProgressRing>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-accent text-[13px] font-semibold">
                <BookOpenText size={15} /> SAT
              </div>
              <div className="text-[20px] font-bold">Цель 1600/1600</div>
              <div className="text-[13px] text-muted">{data?.best ? `Лучший результат: ${data.best.total}` : "Начальный балл не определён"}</div>
            </div>
            <ChevronRight className="text-muted" size={18} />
          </Card>
        </Link>
        <Link href="/study/cpp">
          <Card className="p-5 flex items-center gap-4 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#6366F1] blur-3xl opacity-25" />
            <ProgressRing value={(data?.cpp ?? 0) / 100} size={88} stroke={8} gradient={["#818CF8", "#4F46E5"]}>
              <div className="text-[18px] font-bold tabular">{data?.cpp ?? 0}%</div>
            </ProgressRing>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-[#818CF8] text-[13px] font-semibold">
                <Code2 size={15} /> C++
              </div>
              <div className="text-[20px] font-bold">Senior C++ Developer</div>
              <div className="text-[13px] text-muted">Дорожная карта из 24 тем</div>
            </div>
            <ChevronRight className="text-muted" size={18} />
          </Card>
        </Link>
        <div className="grid grid-cols-2 gap-3">
          <Link href="/study/vocab">
            <Card className="p-4 h-full">
              <Languages className="text-[#22D3EE]" size={22} />
              <div className="font-bold mt-2">Словарь</div>
              <div className="text-[13px] text-muted">
                {data?.due ?? 0} к повторению · {data?.learned ?? 0}/{data?.words ?? 0} выучено
              </div>
            </Card>
          </Link>
          <Link href="/focus">
            <Card className="p-4 h-full">
              <Timer className="text-[#F472B6]" size={22} />
              <div className="font-bold mt-2">Focus Mode</div>
              <div className="text-[13px] text-muted">Полноэкранный таймер концентрации</div>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}
