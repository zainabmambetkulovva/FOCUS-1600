"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, HeartPulse, Palmtree, Sofa } from "lucide-react";
import { Sheet, useToast, cn } from "./ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { changeDayMode, planModeForDate, setDayType } from "@/lib/client/actions";
import { dateKey, formatDateLong } from "@/lib/time";
import type { DailyPlan, DayType } from "@/lib/types";

const DAY_TYPES: { value: DayType; label: string; icon: typeof Sofa; hint: string }[] = [
  { value: "normal", label: "Обычный день", icon: Check, hint: "Полный план и напоминания" },
  { value: "rest", label: "Отдых", icon: Sofa, hint: "Без штрафов и напоминаний" },
  { value: "sick", label: "Болезнь", icon: HeartPulse, hint: "Выздоравливай — без штрафов" },
  { value: "holiday", label: "Выходной / праздник", icon: Palmtree, hint: "Запланированный выходной" },
];

export function ModeSheet({
  open,
  onClose,
  date,
  plan,
  currentTemplateId,
}: {
  open: boolean;
  onClose: () => void;
  date: string;
  plan?: DailyPlan;
  currentTemplateId?: string;
}) {
  const templates = useLiveQuery(async () => live(await db().scheduleTemplate.toArray()).sort((a, b) => a.sortOrder - b.sortOrder), []);
  const toast = useToast();
  const isFuture = date > dateKey(Date.now());
  return (
    <Sheet open={open} onClose={onClose} title={`Режим на ${formatDateLong(date)}`}>
      <div className="grid gap-2 mb-6">
        {templates?.map((t) => {
          const active = t.id === currentTemplateId;
          return (
            <button
              key={t.id}
              onClick={async () => {
                if (isFuture) await planModeForDate(date, t.id);
                else await changeDayMode(date, t.id);
                toast({ text: `Режим ${t.code}: ${t.name}`, kind: "success" });
                onClose();
              }}
              className={cn("flex items-center gap-3 rounded-2xl px-4 py-3.5 text-left hairline transition-colors", active ? "bg-accent-soft" : "bg-card active:bg-card-2")}
            >
              <div className="h-10 w-10 rounded-xl flex items-center justify-center font-black text-white text-[17px]" style={{ background: t.color }}>
                {t.code.slice(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{t.name}</div>
                <div className="text-[13px] text-muted truncate">{t.description}</div>
              </div>
              {active && <Check className="text-accent" size={20} />}
            </button>
          );
        })}
      </div>
      <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted mb-2 px-1">Тип дня</div>
      <div className="grid grid-cols-2 gap-2">
        {DAY_TYPES.map((d) => {
          const active = (plan?.dayType ?? "normal") === d.value;
          const Icon = d.icon;
          return (
            <button
              key={d.value}
              onClick={async () => {
                await setDayType(date, d.value);
                onClose();
              }}
              className={cn("rounded-2xl p-3 text-left hairline", active ? "bg-accent-soft" : "bg-card")}
            >
              <Icon size={18} className={active ? "text-accent" : "text-muted"} />
              <div className="font-semibold text-[14px] mt-1.5">{d.label}</div>
              <div className="text-[12px] text-muted">{d.hint}</div>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
