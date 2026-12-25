"use client";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Card, PageHeader, Segmented, SectionTitle, cn, useToast } from "@/components/ui";
import { Timeline } from "@/components/Timeline";
import { TaskSheet } from "@/components/TaskSheet";
import { ModeSheet } from "@/components/ModeSheet";
import { TemplateEditor } from "@/components/TemplateEditor";
import { AddTaskSheet } from "@/components/AddTaskSheet";
import { useNow, useSettings } from "@/lib/client/hooks";
import { useDay, dayProgress } from "@/lib/client/day";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { getCreds } from "@/lib/client/device";
import { createTemplate } from "@/lib/client/templates";
import { updateSettings } from "@/lib/client/actions";
import { resolveTemplateId } from "@/lib/schedule";
import { addDays, dateKey, formatDateLong, MONTHS_RU, parseDateKey, weekdayOf, WEEKDAYS_SHORT_RU, WEEKDAYS_RU, monthStart } from "@/lib/time";
import type { DailyTask, ScheduleTemplate } from "@/lib/types";
import { SelectField } from "@/components/pickers";

type Tab = "day" | "calendar" | "modes";

export default function SchedulePage() {
  const now = useNow(30_000);
  const [tab, setTab] = useState<Tab>("day");
  const today = now ? dateKey(now) : null;
  if (!today) return null;
  return (
    <div>
      <PageHeader title="Расписание" subtitle="План и режимы" mood="think" />
      <div className="px-4 mt-2">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "day", label: "День" },
            { value: "calendar", label: "Календарь" },
            { value: "modes", label: "Режимы" },
          ]}
        />
      </div>
      <div className="px-4">
        {tab === "day" && <DayTab today={today} now={now} />}
        {tab === "calendar" && <CalendarTab today={today} />}
        {tab === "modes" && <ModesTab />}
      </div>
    </div>
  );
}

function DayTab({ today, now }: { today: string; now: number | null }) {
  const [date, setDate] = useState(today);
  const day = useDay(date);
  const [sheetTask, setSheetTask] = useState<DailyTask | null>(null);
  const [modeOpen, setModeOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const strip = useMemo(() => Array.from({ length: 14 }, (_, i) => addDays(today, i - 3)), [today]);
  const prog = day ? dayProgress(day) : null;

  return (
    <>
      <div className="-mx-4 px-4 mt-4 flex gap-2 overflow-x-auto no-scrollbar snap-x">
        {strip.map((d) => {
          const active = d === date;
          const { day: dd } = parseDateKey(d);
          return (
            <button
              key={d}
              onClick={() => setDate(d)}
              className={cn("snap-start shrink-0 w-[52px] h-[68px] rounded-2xl flex flex-col items-center justify-center hairline transition-colors", active ? "bg-accent text-white border-transparent" : "bg-card")}
            >
              <span className={cn("text-[11px] font-semibold uppercase", active ? "text-white/80" : "text-muted")}>{WEEKDAYS_SHORT_RU[weekdayOf(d)]}</span>
              <span className="text-[19px] font-bold tabular">{dd}</span>
              {d === today && <span className={cn("h-1 w-1 rounded-full mt-0.5", active ? "bg-white" : "bg-accent")} />}
            </button>
          );
        })}
      </div>

      {day && (
        <>
          <Card className="mt-4 p-4 flex items-center gap-3" onClick={() => setModeOpen(true)}>
            <div className="h-11 w-11 rounded-xl flex items-center justify-center text-white font-black text-[18px]" style={{ background: day.template?.color }}>
              {day.template?.code.slice(0, 2)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] text-muted">
                {WEEKDAYS_RU[weekdayOf(date)]}, {formatDateLong(date)}
                {day.plan?.dayType && day.plan.dayType !== "normal" ? " · день отдыха" : ""}
              </div>
              <div className="font-semibold truncate">{day.plan?.templateName || day.template?.name}</div>
            </div>
            {prog && date <= today && <div className="text-[15px] font-bold tabular text-accent">{prog.percent}%</div>}
            <ChevronRight size={18} className="text-muted" />
          </Card>
          {!day.plan?.materialized && date > today && (
            <p className="text-[12px] text-faint mt-2 px-1">Будущий день: задачи создадутся из режима в этот день. Изменения режима до этого момента учитываются.</p>
          )}
          <SectionTitle
            action={
              date >= today ? (
                <button onClick={() => setAddOpen(true)} className="text-accent text-[14px] font-semibold flex items-center gap-1">
                  <Plus size={16} /> Задача
                </button>
              ) : undefined
            }
          >
            Timeline
          </SectionTitle>
          <Timeline date={date} tasks={day.tasks} completions={day.completions} now={date === today || date === addDays(today, -1) ? now : null} onTap={setSheetTask} />
          <TaskSheet task={sheetTask} completion={sheetTask ? day.completions.get(sheetTask.id) : undefined} onClose={() => setSheetTask(null)} />
          <ModeSheet open={modeOpen} onClose={() => setModeOpen(false)} date={date} plan={day.plan} currentTemplateId={day.template?.id} />
          <AddTaskSheet open={addOpen} onClose={() => setAddOpen(false)} date={date} />
        </>
      )}
    </>
  );
}

function CalendarTab({ today }: { today: string }) {
  const [month, setMonth] = useState(monthStart(today));
  const [picked, setPicked] = useState<string | null>(null);
  const settings = useSettings();
  const data = useLiveQuery(async () => {
    const { deviceId } = await getCreds();
    const [plans, templates] = await Promise.all([db().dailyPlan.toArray(), db().scheduleTemplate.toArray()]);
    return { deviceId, plans: new Map(live(plans).map((p) => [p.date, p])), templates: live(templates).sort((a, b) => a.sortOrder - b.sortOrder) };
  }, []);
  const { year, month: m } = parseDateKey(month);
  const first = weekdayOf(month);
  const offset = first === 0 ? 6 : first - 1;
  const daysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => addDays(month, i))];
  const pickedPlan = picked ? data?.plans.get(picked) : undefined;
  const pickedTpl = picked && data ? resolveTemplateId(picked, pickedPlan, settings?.weekdayModes, data.templates) : undefined;

  return (
    <>
      <div className="flex items-center justify-between mt-5 mb-3 px-1">
        <button aria-label="Предыдущий месяц" onClick={() => setMonth(monthStart(addDays(month, -1)))} className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center">
          <ChevronLeft size={18} />
        </button>
        <div className="text-[17px] font-bold">
          {MONTHS_RU[m - 1]} {year}
        </div>
        <button aria-label="Следующий месяц" onClick={() => setMonth(addDays(month, daysInMonth))} className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center">
          <ChevronRight size={18} />
        </button>
      </div>
      <Card className="p-3">
        <div className="grid grid-cols-7 gap-1 mb-1">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
            <div key={d} className="text-center text-[11px] font-semibold text-muted py-1">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d || !data) return <div key={i} />;
            const plan = data.plans.get(d);
            const tplId = resolveTemplateId(d, plan, settings?.weekdayModes, data.templates);
            const tpl = data.templates.find((t) => t.id === tplId);
            const explicit = !!plan?.templateId;
            const off = plan && plan.dayType !== "normal";
            return (
              <button
                key={d}
                onClick={() => setPicked(d)}
                className={cn("aspect-square rounded-xl flex flex-col items-center justify-center relative", d === today ? "ring-2 ring-accent" : "", d < today && "opacity-50")}
                style={{ background: tpl ? `${tpl.color}${explicit ? "38" : "16"}` : undefined }}
              >
                <span className="text-[13px] font-semibold tabular">{parseDateKey(d).day}</span>
                <span className="text-[10px] font-black" style={{ color: tpl?.color }}>
                  {off ? "•" : tpl?.code.slice(0, 2)}
                </span>
              </button>
            );
          })}
        </div>
      </Card>
      <p className="text-[12px] text-faint mt-2 px-1">Яркая ячейка — режим выбран вручную, бледная — по дню недели. Нажмите на дату, чтобы запланировать режим.</p>
      <WeekdayDefaults templates={data?.templates ?? []} />
      {picked && (
        <ModeSheet open={!!picked} onClose={() => setPicked(null)} date={picked} plan={pickedPlan} currentTemplateId={pickedTpl ?? undefined} />
      )}
    </>
  );
}

function WeekdayDefaults({ templates }: { templates: ScheduleTemplate[] }) {
  const settings = useSettings();
  const toast = useToast();
  if (!settings) return null;
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <SectionTitle>Режимы по дням недели</SectionTitle>
      <Card className="divide-y divide-[var(--line)]">
        {order.map((wd) => (
          <div key={wd} className="flex items-center justify-between px-4 py-2.5">
            <span className="text-[15px]">{WEEKDAYS_RU[wd]}</span>
            <div className="max-w-[200px] min-w-[140px]">
              <SelectField
                compact
                title={`Режим: ${WEEKDAYS_RU[wd]}`}
                value={settings.weekdayModes[String(wd)] ?? ""}
                placeholder="Не выбран"
                options={templates.map((t) => ({ value: t.id, label: `${t.code} — ${t.name}`, color: t.color }))}
                onChange={async (v) => {
                  await updateSettings({ weekdayModes: { ...settings.weekdayModes, [String(wd)]: v } });
                  toast({ text: "Сохранено", kind: "success" });
                }}
              />
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}

function ModesTab() {
  const templates = useLiveQuery(async () => live(await db().scheduleTemplate.toArray()).sort((a, b) => a.sortOrder - b.sortOrder), []);
  const counts = useLiveQuery(async () => {
    const items = live(await db().scheduleItem.toArray());
    const m = new Map<string, number>();
    items.forEach((i) => m.set(i.templateId, (m.get(i.templateId) ?? 0) + 1));
    return m;
  }, []);
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <>
      <div className="grid gap-3 mt-5">
        {templates?.map((t) => (
          <Card key={t.id} className="p-4 flex items-center gap-3" onClick={() => setEditing(t.id)}>
            <div className="h-12 w-12 rounded-2xl flex items-center justify-center text-white font-black text-[20px]" style={{ background: t.color }}>
              {t.code.slice(0, 2)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold truncate">{t.name}</div>
              <div className="text-[13px] text-muted truncate">
                {counts?.get(t.id) ?? 0} пунктов · {t.description || "без описания"}
              </div>
            </div>
            <ChevronRight size={18} className="text-muted" />
          </Card>
        ))}
        <button
          onClick={async () => {
            const t = await createTemplate();
            setEditing(t.id);
          }}
          className="h-14 rounded-[26px] border-2 border-dashed border-[var(--line-strong)] text-muted font-semibold flex items-center justify-center gap-2"
        >
          <Plus size={18} /> Новый режим
        </button>
      </div>
      <TemplateEditor templateId={editing} onClose={() => setEditing(null)} />
    </>
  );
}
