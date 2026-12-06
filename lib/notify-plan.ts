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
  /** Уведомления по предметам (настройки обучения). Отсутствующий ключ = включено. */
  subjectNotify?: Record<string, boolean>;
}

/** Ключ переключателя «уведомления по предмету» для категории задачи. */
export function notifyKeyFor(category: string): string | null {
  switch (category) {
    case "english":
    case "sat_rw":
      return "english";
    case "turkish":
    case "chinese":
    case "cpp":
      return category;
    case "math":
    case "sat":
    case "sat_math":
      return "math";
    case "vocab":
    case "sat_vocab":
      return "vocab";
    case "review":
      return "errors";
    case "weekly_report":
      return "report";
    default:
      return null;
  }
}

const subjectOn = (s: NotifySettings, category: string) => {
  const k = notifyKeyFor(category);
  return !k || s.subjectNotify?.[k] !== false;
};

/** Куда ведёт уведомление: учебные пункты открывают нужный раздел программы. */
export function urlFor(category: string): string {
  switch (category) {
    case "english":
    case "turkish":
    case "chinese":
    case "math":
      return `/study/${category}`;
    case "sat":
    case "sat_math":
    case "sat_rw":
      return "/study/sat";
    case "vocab":
    case "sat_vocab":
      return "/study/vocab";
    case "review":
      return "/study/errors";
    case "weekly_report":
      return "/study/report";
    case "cpp":
      return "/study/cpp";
    default:
      return "/";
  }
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
    case "vocab":
      return "Время повторить слова — карточки ждут";
    case "english":
      return `English: ${task.title}. Откройте текущий урок`;
    case "turkish":
      return `Türkçe zamanı! ${task.title}`;
    case "chinese":
      return `学习中文 — ${task.title}`;
    case "math":
    case "sat_math":
      return `Математика: ${task.title}`;
    case "review":
      return "Повторение: журнал ошибок и материал недели";
    case "weekly_report":
      return "Воскресный отчёт: подведите итоги недели";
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
      if (!subjectOn(settings, task.category)) continue;
      if (closedTaskIds.has(task.id)) continue;
      const base = `${day.date}:${task.id}:${start}`;
      const reminderAt = start - lead * MIN_MS;
      if (task.category !== "wake" && inWindow(reminderAt)) {
        out.push({
          key: `pre:${base}`,
          at: reminderAt,
          title: "FOCUS 1600",
          body: `Через ${lead} минут начинается ${task.title}`,
          url: urlFor(task.category),
          silent: !settings.soundEnabled,
        });
      }
      if ((settings.notifyAtStart || task.category === "wake") && inWindow(start)) {
        out.push({
          key: `start:${base}`,
          at: start,
          title: "FOCUS 1600",
          body: startMessage(task),
          url: urlFor(task.category),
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

export interface LearningDigest {
  /** Дата (Asia/Bishkek) и время отправки в минутах от полуночи. */
  date: string;
  at: number;
  weekday: number;
  wordsDue: number;
  errorsDue: number;
  reportSaved: boolean;
}

/**
 * Учебная сводка: один раз в день — сколько слов и ошибок ждут повторения (только если они есть);
 * в воскресенье — напоминание о недельном отчёте, если он ещё не сохранён.
 */
export function learningDigestNotifications(now: number, d: LearningDigest, settings: NotifySettings): PlannedNotification[] {
  if (!settings.notificationsEnabled) return [];
  const inWindow = d.at <= now && d.at > now - LOOKBACK_MS;
  if (!inWindow) return [];
  const out: PlannedNotification[] = [];
  const parts: string[] = [];
  if (d.wordsDue > 0 && settings.subjectNotify?.vocab !== false) parts.push(`${d.wordsDue} слов`);
  if (d.errorsDue > 0 && settings.subjectNotify?.errors !== false) parts.push(`${d.errorsDue} ошибок`);
  if (parts.length) {
    out.push({
      key: `digest:${d.date}`,
      at: d.at,
      title: "FOCUS 1600 · повторение",
      body: `Сегодня к повторению: ${parts.join(" и ")}.`,
      url: d.errorsDue > 0 && settings.subjectNotify?.errors !== false ? "/study/errors" : "/study/vocab",
      silent: !settings.soundEnabled,
    });
  }
  if (d.weekday === 0 && !d.reportSaved && settings.subjectNotify?.report !== false) {
    out.push({
      key: `report:${d.date}`,
      at: d.at,
      title: "Отчёт недели",
      body: "Воскресенье — время подвести итоги и сохранить отчёт недели.",
      url: "/study/report",
      silent: !settings.soundEnabled,
    });
  }
  return out;
}
