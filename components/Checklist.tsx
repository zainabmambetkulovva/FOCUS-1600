"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Minus, Pencil, Plus, Trash2 } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/client/db";
import { live, put, remove } from "@/lib/client/store";
import { setHabit } from "@/lib/client/actions";
import { uuid } from "@/lib/client/device";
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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  if (!data) return null;
  const items = data.habits.filter((h) => habitApplies(h, template));
  const add = async () => {
    const title = draft.trim().slice(0, 120);
    if (!title) return;
    await put("habit", { id: uuid(), key: `custom-${Date.now()}`, title, appliesTo: "all", sortOrder: (data.habits.at(-1)?.sortOrder ?? 0) + 1, active: true });
    setDraft("");
  };
  const excusedDay = dayType !== "normal";
  const done = items.filter((h) => data.logs.get(h.id)?.status === "done").length;

  return (
    <Card className="p-2">
      <div className="flex items-center justify-between gap-3 px-3 pt-2 pb-1">
        <div className="text-[13px] text-muted">
          {items.length === 0 ? "Пока пусто" : excusedDay ? "День отдыха — отметки без штрафов" : `${done} из ${items.length} выполнено`}
        </div>
        <div className="flex items-center gap-3">
          {items.length > 0 && (
            <div className="h-1.5 w-20 rounded-full bg-[var(--ring-track)] overflow-hidden">
              <motion.div className="h-full bg-accent rounded-full" animate={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
            </div>
          )}
          <button type="button" onClick={() => setEditing(!editing)} className="text-[13px] font-semibold text-accent flex items-center gap-1">
            {editing ? "Готово" : <><Pencil size={13} /> Изменить</>}
          </button>
        </div>
      </div>
      <ul>
        {items.map((h) => {
          const st = data.logs.get(h.id)?.status;
          return (
            <li key={h.id} className="flex items-center">
              <button
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-card-2 text-left"
                onClick={() => setHabit(h.id, date, st === "done" ? "missed" : st === "missed" ? "excused" : st === "excused" ? null : "done")}
              >
                <motion.span
                  whileTap={{ scale: 0.8 }}
                  className={cn(
                    "h-6 w-6 rounded-[12px] flex items-center justify-center shrink-0 border-2 transition-colors",
                    st === "done" ? "bg-accent border-accent text-white" : st === "missed" ? "border-danger/60 text-danger" : st === "excused" ? "border-faint text-faint" : "border-[var(--line-strong)]",
                  )}
                >
                  {st === "done" && <Check size={15} strokeWidth={3} />}
                  {st === "missed" && <Minus size={15} strokeWidth={3} />}
                  {st === "excused" && <span className="text-[10px] font-bold">У</span>}
                </motion.span>
                <span className={cn("text-[15px]", st === "done" && "text-muted line-through")}>{h.title}</span>
              </button>
              {editing && (
                <button type="button" aria-label={`Удалить «${h.title}»`} onClick={() => remove("habit", [h.id])} className="h-10 w-10 shrink-0 flex items-center justify-center text-danger">
                  <Trash2 size={17} />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {(editing || items.length === 0) && (
        <form
          className="flex gap-2 px-2 pt-1 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <input className="field !h-11 flex-1" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Новый пункт, например «30 минут чтения»" maxLength={120} />
          <button type="submit" aria-label="Добавить" disabled={!draft.trim()} className="h-11 w-11 shrink-0 rounded-xl bg-accent text-white flex items-center justify-center disabled:opacity-40">
            <Plus size={18} />
          </button>
        </form>
      )}
      {items.length > 0 && <div className="px-3 pb-2 text-[11px] text-faint">Нажатие: выполнено → не выполнено → «У» уважительная причина (без штрафа) → сброс.</div>}
    </Card>
  );
}
