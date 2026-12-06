"use client";
import { Card, cn } from "@/components/ui";
import type { SkillView } from "@/lib/edu/progress";

/** Навыки: процент только по проверенным заданиям тестов; без данных — «Не проверено». */
export function SkillList({ views }: { views: SkillView[] }) {
  return (
    <Card className="p-4 grid gap-3">
      {views.map((v) => (
        <div key={v.skill}>
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-medium">{v.label}</span>
            <span className={cn("tabular", v.pct === null ? "text-faint" : "text-fg")}>
              {v.pct === null ? "Не проверено" : `${v.recentPct ?? v.pct}%`}
              {v.pct !== null && <span className="text-faint"> · {v.total} отв.</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-card-2 mt-1.5 overflow-hidden">
            {v.pct !== null && (
              <div
                className="h-full rounded-full"
                style={{ width: `${v.recentPct ?? v.pct}%`, background: (v.recentPct ?? v.pct) >= 80 ? "var(--success)" : (v.recentPct ?? v.pct) >= 60 ? "#FBBF24" : "var(--danger)" }}
              />
            )}
          </div>
          {v.lowData && <div className="text-[11px] text-faint mt-0.5">Мало ответов для вывода (меньше 5)</div>}
        </div>
      ))}
      <div className="text-[11px] text-faint">Точность считается по последним 20 ответам в тестах. Практика внутри урока не учитывается.</div>
    </Card>
  );
}
