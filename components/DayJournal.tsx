"use client";
import { useEffect, useState } from "react";
import { BedDouble, Smartphone, Sunrise } from "lucide-react";
import { Card } from "./ui";
import { updatePlanFields } from "@/lib/client/actions";
import type { DailyPlan } from "@/lib/types";
import { formatClock } from "@/lib/time";

/** Ручные отметки дня: подъём, отбой, время в соцсетях. */
export function DayJournal({ date, plan }: { date: string; plan?: DailyPlan }) {
  const [social, setSocial] = useState<string>(plan?.socialMinutes?.toString() ?? "");
  useEffect(() => setSocial(plan?.socialMinutes?.toString() ?? ""), [plan?.socialMinutes]);

  return (
    <Card className="p-4 grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <TimeMark
          icon={<Sunrise size={16} />}
          label="Подъём"
          value={plan?.wakeTime ?? null}
          onSet={(v) => updatePlanFields(date, { wakeTime: v })}
        />
        <TimeMark
          icon={<BedDouble size={16} />}
          label="Отбой"
          value={plan?.bedTime ?? null}
          onSet={(v) => updatePlanFields(date, { bedTime: v })}
        />
      </div>
      <div>
        <div className="flex items-center gap-2 text-[13px] text-muted mb-1.5">
          <Smartphone size={16} /> Соцсети сегодня (минут, вручную)
        </div>
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            className="field tabular"
            placeholder="0"
            value={social}
            onChange={(e) => setSocial(e.target.value.replace(/\D/g, "").slice(0, 4))}
            onBlur={() => updatePlanFields(date, { socialMinutes: social === "" ? null : Number(social) })}
          />
          {[0, 15, 30].map((v) => (
            <button
              key={v}
              className="h-[46px] px-3.5 rounded-[14px] bg-card-2 hairline text-[14px] font-semibold shrink-0"
              onClick={() => {
                setSocial(String(v));
                void updatePlanFields(date, { socialMinutes: v });
              }}
            >
              {v}
            </button>
          ))}
        </div>
        <p className="text-[12px] text-faint mt-1.5">
          Приложение не может блокировать Instagram или TikTok на iPhone — используйте «Экранное время» в настройках iOS, а здесь отмечайте результат честно.
        </p>
      </div>
    </Card>
  );
}

function TimeMark({ icon, label, value, onSet }: { icon: React.ReactNode; label: string; value: string | null; onSet: (v: string | null) => void }) {
  return (
    <div className="rounded-2xl bg-card-2 hairline p-3">
      <div className="flex items-center gap-1.5 text-[13px] text-muted">
        {icon} {label}
      </div>
      <input
        type="time"
        className="mt-1 w-full bg-transparent text-[22px] font-bold tabular outline-none"
        value={value ?? ""}
        onChange={(e) => onSet(e.target.value || null)}
        aria-label={label}
      />
      {!value && (
        <button className="text-[12px] text-accent font-semibold" onClick={() => onSet(formatClock(Date.now(), false))}>
          Отметить сейчас
        </button>
      )}
    </div>
  );
}
