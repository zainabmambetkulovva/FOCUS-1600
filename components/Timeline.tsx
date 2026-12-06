"use client";
import { motion } from "framer-motion";
import { Bell, Check, Moon, SkipForward, CornerUpRight } from "lucide-react";
import { CATEGORY_META, type Category } from "@/lib/defaults";
import { atMinute, minToHHMM, spanMinutes, crossesMidnight, MIN_MS } from "@/lib/time";
import type { DailyTask, TaskCompletion } from "@/lib/types";
import { cn } from "./ui";

export function categoryColor(c: string) {
  return CATEGORY_META[c as Category]?.color ?? "#8B5CF6";
}

/** Интерактивный вертикальный timeline дня. */
export function Timeline({
  date,
  tasks,
  completions,
  now,
  onTap,
  compact,
}: {
  date: string;
  tasks: DailyTask[];
  completions: Map<string, TaskCompletion>;
  now: number | null;
  onTap?: (t: DailyTask) => void;
  compact?: boolean;
}) {
  return (
    <ol className="relative">
      {tasks.map((t, i) => {
        const start = atMinute(date, t.startMin);
        const end = start + spanMinutes(t.startMin, t.endMin) * MIN_MS;
        const isNow = now !== null && now >= start && now < end;
        const past = now !== null && now >= end;
        const comp = completions.get(t.id);
        const color = categoryColor(t.category);
        const progress = isNow && now !== null ? (now - start) / (end - start) : past ? 1 : 0;
        const last = i === tasks.length - 1;
        return (
          <motion.li
            key={t.id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: Math.min(i * 0.02, 0.3) }}
            className="relative flex gap-3"
          >
            <div className="w-[46px] shrink-0 pt-3 text-right">
              <div className={cn("text-[13px] font-semibold tabular", isNow ? "text-fg" : "text-muted")}>{minToHHMM(t.startMin)}</div>
            </div>
            <div className="relative flex flex-col items-center w-4 shrink-0">
              <div
                className={cn("mt-[15px] h-3 w-3 rounded-full z-10 transition-all", isNow && "ring-4")}
                style={{ background: comp?.status === "done" || past ? color : "transparent", border: `2px solid ${color}`, ["--tw-ring-color" as string]: `${color}40` }}
              />
              {!last && (
                <div className="absolute top-[27px] bottom-[-15px] w-[2px] rounded-full bg-[var(--line-strong)] overflow-hidden">
                  <div className="w-full" style={{ height: `${progress * 100}%`, background: color, opacity: 0.8 }} />
                </div>
              )}
            </div>
            <button
              onClick={() => onTap?.(t)}
              className={cn(
                "flex-1 min-w-0 text-left mb-2 rounded-2xl px-3.5 py-2.5 transition-colors",
                isNow ? "bg-card glow" : "active:bg-card",
                comp && comp.status !== "done" && "opacity-55",
              )}
            >
              <div className="flex items-center gap-2">
                <span className={cn("text-[15px] font-semibold truncate", comp?.status === "done" && "line-through decoration-2 text-muted")}>{t.title}</span>
                {t.category === "sleep" && <Moon size={13} className="text-muted shrink-0" />}
                {t.notify && !compact && <Bell size={12} className="text-faint shrink-0" />}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[12px] text-muted tabular">
                <span>
                  {minToHHMM(t.startMin)}–{minToHHMM(t.endMin)}
                  {crossesMidnight(t.startMin, t.endMin) && " (+1)"}
                </span>
                <span className="text-faint">·</span>
                <span>{spanMinutes(t.startMin, t.endMin)} мин</span>
                {comp && <StatusBadge status={comp.status} />}
                {isNow && <span className="ml-auto text-accent font-semibold">сейчас</span>}
              </div>
            </button>
          </motion.li>
        );
      })}
    </ol>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === "done")
    return (
      <span className="inline-flex items-center gap-0.5 text-success font-semibold">
        <Check size={12} /> готово
      </span>
    );
  if (status === "skipped")
    return (
      <span className="inline-flex items-center gap-0.5 text-warning font-semibold">
        <SkipForward size={12} /> пропуск
      </span>
    );
  return (
    <span className="inline-flex items-center gap-0.5 text-accent font-semibold">
      <CornerUpRight size={12} /> перенесено
    </span>
  );
}
