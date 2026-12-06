/**
 * Чистая функция планирования уведомлений. Сервер вызывает её при каждом
 * запуске внешнего планировщика; дубли отсекаются уникальным ключом в NotificationLog.
 */
import { toTimeline, type TaskLike } from "./schedule";
import { MIN_MS } from "./time";

export const LOOKBACK_MS = 10 * MIN_MS;

export interface NotifyDay {
  date: string;
  dayType: string;
  tasks: TaskLike[];
}

export interface NotifySettings {
  notificationsEnabled: boolean;
  notifyLeadMinutes: number;
  notifyAtStart: boolean;
  soundEnabled: boolean;
}

export interface PlannedNotification {
  key: string;
  at: number;
  title: string;
  body: string;
  url: string;
  silent: boolean;
}

function startMessage(task: TaskLike): string {
  switch (task.category) {
    case "wake":
      return "Доброе утро! Пора вставать";
    case "sleep_prep":
      return "Пора завершать дела и готовиться ко сну";
    case "cpp":
      return `Пора изучать C++ — ${task.title}`;
    case "homework":
      return "Время домашнего задания";
    case "sat_vocab":
      return "Время повторить SAT-слова";
    default:
      return `Начинается: ${task.title}`;
  }
}

export function planNotifications(
  now: number,
  days: NotifyDay[],
  settings: NotifySettings,
  closedTaskIds: Set<string>,
): PlannedNotification[] {
  if (!settings.notificationsEnabled) return [];
  const lead = [5, 10, 15].includes(settings.notifyLeadMinutes) ? settings.notifyLeadMinutes : 5;
  const out: PlannedNotification[] = [];
  const inWindow = (at: number) => at <= now && at > now - LOOKBACK_MS;

  for (const day of days) {
    if (day.dayType !== "normal") continue; // отдых/болезнь/праздник — без напоминаний
    for (const { task, start } of toTimeline(day.date, day.tasks)) {
      if (!task.notify || task.category === "sleep") continue;
      if (closedTaskIds.has(task.id)) continue;
      const base = `${day.date}:${task.id}:${start}`;
      const reminderAt = start - lead * MIN_MS;
      if (task.category !== "wake" && inWindow(reminderAt)) {
        out.push({
          key: `pre:${base}`,
          at: reminderAt,
          title: "FOCUS 1600",
          body: `Через ${lead} минут начинается ${task.title}`,
          url: "/",
          silent: !settings.soundEnabled,
        });
      }
      if ((settings.notifyAtStart || task.category === "wake") && inWindow(start)) {
        out.push({
          key: `start:${base}`,
          at: start,
          title: "FOCUS 1600",
          body: startMessage(task),
          url: "/",
          silent: !settings.soundEnabled,
        });
      }
    }
  }
  return out;
}

export interface RunningSessionLike {
  id: string;
  title: string;
  status: string;
  plannedMinutes: number | null;
  accumulatedMs: number;
  lastResumedAt: number | null;
}

export function focusEndNotifications(now: number, sessions: RunningSessionLike[], settings: NotifySettings): PlannedNotification[] {
  if (!settings.notificationsEnabled) return [];
  const out: PlannedNotification[] = [];
  for (const s of sessions) {
    if (s.status !== "running" || !s.plannedMinutes || !s.lastResumedAt) continue;
    const endAt = s.lastResumedAt + s.plannedMinutes * MIN_MS - s.accumulatedMs;
    if (endAt <= now && endAt > now - LOOKBACK_MS) {
      out.push({
        key: `focus:${s.id}:${endAt}`,
        at: endAt,
        title: "Фокус-сессия завершена",
        body: `«${s.title}» — отличная работа! Сделай перерыв.`,
        url: "/focus",
        silent: !settings.soundEnabled,
      });
    }
  }
  return out;
}
