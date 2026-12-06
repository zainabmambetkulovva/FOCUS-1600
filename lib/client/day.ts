"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "./db";
import { live } from "./store";
import { getCreds } from "./device";
import { settingsIdFor } from "./seed";
import { byStart, effectiveTasks, planIdFor, resolveTemplateId, type TaskLike } from "../schedule";
import { addDays, spanMinutes } from "../time";
import type { DailyPlan, DailyTask, ScheduleTemplate, TaskCompletion } from "../types";

export interface DayData {
  date: string;
  plan: DailyPlan | undefined;
  template: ScheduleTemplate | undefined;
  tasks: DailyTask[];
  completions: Map<string, TaskCompletion>;
}

export const COUNTABLE = (t: { category: string }) => t.category !== "sleep";

async function loadDay(date: string): Promise<DayData> {
  const { deviceId } = await getCreds();
  const d = db();
  const [planRaw, settings, templates, completions] = await Promise.all([
    d.dailyPlan.get(planIdFor(deviceId, date)),
    d.settings.get(settingsIdFor(deviceId)),
    d.scheduleTemplate.toArray(),
    d.taskCompletion.where("date").equals(date).toArray(),
  ]);
  const plan = planRaw && !planRaw.deletedAt ? planRaw : undefined;
  const liveTemplates = live(templates).sort((a, b) => a.sortOrder - b.sortOrder);
  const templateId = resolveTemplateId(date, plan, settings?.weekdayModes, liveTemplates);
  const template = liveTemplates.find((t) => t.id === templateId);
  const rawTasks = live(await d.dailyTask.where("date").equals(date).toArray());
  const items = templateId ? live(await d.scheduleItem.where("templateId").equals(templateId).toArray()) : [];
  const tasks = effectiveTasks(date, plan, rawTasks, templateId, items) as DailyTask[];
  // Виртуальные задачи (план ещё не материализован) получают недостающие поля.
  const normalized = tasks.map((t) =>
    "planId" in t ? t : ({ ...(t as TaskLike), planId: planIdFor(deviceId, date), source: "template", scheduleItemId: null, updatedAt: 0 } as DailyTask),
  );
  return {
    date,
    plan,
    template,
    tasks: normalized.sort(byStart),
    completions: new Map(live(completions).map((c) => [c.taskId, c])),
  };
}

export function useDay(date: string | null): DayData | undefined {
  return useLiveQuery(() => (date ? loadDay(date) : undefined), [date]);
}

export function useThreeDays(today: string | null) {
  return useLiveQuery(async () => {
    if (!today) return undefined;
    const [y, t, n] = await Promise.all([loadDay(addDays(today, -1)), loadDay(today), loadDay(addDays(today, 1))]);
    return { yesterday: y, today: t, tomorrow: n };
  }, [today]);
}

export function dayProgress(day: DayData) {
  const countable = day.tasks.filter(COUNTABLE);
  const done = countable.filter((t) => day.completions.get(t.id)?.status === "done");
  const closed = countable.filter((t) => day.completions.has(t.id));
  return {
    total: countable.length,
    done: done.length,
    closed: closed.length,
    percent: countable.length ? Math.round((done.length / countable.length) * 100) : 0,
    plannedMinutes: countable.reduce((s, t) => s + spanMinutes(t.startMin, t.endMin), 0),
  };
}
