"use client";
import { motion } from "framer-motion";
import { Check, Minus } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { setHabit } from "@/lib/client/actions";
import type { Habit, HabitLog, ScheduleTemplate } from "@/lib/types";
import { Card, cn } from "./ui";

export function habitApplies(h: Habit, tpl: Pick<ScheduleTemplate, "hasSchool" | "hasWork" | "isWeekend"> | undefined) {
  if (!h.active || h.deletedAt) return false;
  if (!tpl) return h.appliesTo === "all";
  switch (h.appliesTo) {
    case "school":
      return tpl.hasSchool;
    case "work":
      return tpl.hasWork;
    case "weekend":
      return tpl.isWeekend;
    case "weekday":
      return !tpl.isWeekend;
    default:
      return true;
  }
}

/** Ежедневный чек-лист дисциплины, адаптированный под режим дня. */
export function Checklist({ date, template, dayType }: { date: string; template?: ScheduleTemplate; dayType: string }) {
  const data = useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([db().habit.toArray(), db().habitLog.where("date").equals(date).toArray()]);
    return {
      habits: live(habits).sort((a, b) => a.sortOrder - b.sortOrder),
      logs: new Map(live(logs).map((l) => [l.habitId, l] as [string, HabitLog])),
    };
  }, [date]);
  if (!data) return null;
  const items = data.habits.filter((h) => habitApplies(h, template));
  const excusedDay = dayType !== "normal";
  const done = items.filter((h) => data.logs.get(h.id)?.status === "done").length;

  return (
    <Card className="p-2">
      <div className="flex items-center justify-between px-3 pt-2 pb-1">
        <div className="text-[13px] text-muted">
          {excusedDay ? "День отдыха — отметки без штрафов" : `${done} из ${items.length} выполнено`}
        </div>
        <div className="h-1.5 w-24 rounded-full bg-[var(--ring-track)] overflow-hidden">
          <motion.div className="h-full bg-accent rounded-full" animate={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
        </div>
      </div>
      <ul>
        {items.map((h) => {
          const st = data.logs.get(h.id)?.status;
          return (
            <li key={h.id}>
              <button
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-card-2 text-left"
                onClick={() => setHabit(h.id, date, st === "done" ? "missed" : st === "missed" ? "excused" : st === "excused" ? null : "done")}
              >
                <motion.span
                  whileTap={{ scale: 0.8 }}
                  className={cn(
                    "h-6 w-6 rounded-[8px] flex items-center justify-center shrink-0 border-2 transition-colors",
                    st === "done" ? "bg-accent border-accent text-white" : st === "missed" ? "border-danger/60 text-danger" : st === "excused" ? "border-faint text-faint" : "border-[var(--line-strong)]",
                  )}
                >
                  {st === "done" && <Check size={15} strokeWidth={3} />}
                  {st === "missed" && <Minus size={15} strokeWidth={3} />}
                  {st === "excused" && <span className="text-[10px] font-bold">У</span>}
                </motion.span>
                <span className={cn("text-[15px]", st === "done" && "text-muted line-through")}>{h.title}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="px-3 pb-2 text-[11px] text-faint">Нажатие: выполнено → не выполнено → «У» уважительная причина (без штрафа) → сброс.</div>
    </Card>
  );
}
