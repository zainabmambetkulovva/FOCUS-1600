/**
 * Работа со временем в часовом поясе Asia/Bishkek (UTC+6, без перехода на летнее время).
 * Все вычисления — по абсолютным timestamp'ам (Date.now()), а не по счётчикам.
 */
export const TZ = "Asia/Bishkek";
export const TZ_OFFSET_MIN = 6 * 60;
const OFFSET_MS = TZ_OFFSET_MIN * 60_000;
export const DAY_MS = 86_400_000;
export const MIN_MS = 60_000;

export const WEEKDAYS_RU = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
export const WEEKDAYS_SHORT_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
export const MONTHS_RU_GEN = [
  "января", "февраля", "марта", "апреля", "мая", "июня",
  "июля", "августа", "сентября", "октября", "ноября", "декабря",
];
export const MONTHS_RU = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

export interface ZonedParts {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = воскресенье
  minuteOfDay: number;
}

export function zonedParts(ms: number): ZonedParts {
  const d = new Date(ms + OFFSET_MS);
  const hour = d.getUTCHours();
  const minute = d.getUTCMinutes();
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour,
    minute,
    second: d.getUTCSeconds(),
    weekday: d.getUTCDay(),
    minuteOfDay: hour * 60 + minute,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Ключ даты YYYY-MM-DD для момента ms в Бишкеке. */
export function dateKey(ms: number): string {
  const p = zonedParts(ms);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function parseDateKey(key: string): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function isDateKey(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/** Timestamp начала суток (00:00 Бишкек) для даты. */
export function dayStartMs(key: string): number {
  const { year, month, day } = parseDateKey(key);
  return Date.UTC(year, month - 1, day) - OFFSET_MS;
}

/** Абсолютное время для минуты дня (может быть >= 1440 — следующий день). */
export function atMinute(key: string, minuteOfDay: number): number {
  return dayStartMs(key) + minuteOfDay * MIN_MS;
}

export function addDays(key: string, n: number): string {
  const { year, month, day } = parseDateKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function weekdayOf(key: string): number {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function diffDays(a: string, b: string): number {
  return Math.round((dayStartMs(b) - dayStartMs(a)) / DAY_MS);
}

export function minToHHMM(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function hhmmToMin(v: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

/** Длительность интервала в минутах с учётом перехода через полночь. */
export function spanMinutes(startMin: number, endMin: number): number {
  return endMin > startMin ? endMin - startMin : endMin + 1440 - startMin;
}

export function crossesMidnight(startMin: number, endMin: number): boolean {
  return endMin <= startMin;
}

export function formatClock(ms: number, withSeconds = true): string {
  const p = zonedParts(ms);
  return withSeconds ? `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}` : `${pad(p.hour)}:${pad(p.minute)}`;
}

/** 01:02:03 или 02:03 для длительности в мс. */
export function formatDuration(ms: number, forceHours = false): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 || forceHours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** «1 ч 25 мин» */
export function formatMinutesHuman(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} мин`;
  if (r === 0) return `${h} ч`;
  return `${h} ч ${r} мин`;
}

export function formatDateLong(key: string): string {
  const { month, day } = parseDateKey(key);
  return `${day} ${MONTHS_RU_GEN[month - 1]}`;
}

export function formatDateShort(key: string): string {
  const { month, day } = parseDateKey(key);
  return `${pad(day)}.${pad(month)}`;
}

/** Ключи дат от from до to включительно. */
export function rangeKeys(from: string, to: string): string[] {
  const out: string[] = [];
  let k = from;
  let guard = 0;
  while (k <= to && guard++ < 4000) {
    out.push(k);
    k = addDays(k, 1);
  }
  return out;
}

/** Понедельник недели для даты. */
export function weekStart(key: string): string {
  const wd = weekdayOf(key);
  return addDays(key, wd === 0 ? -6 : 1 - wd);
}

export function monthStart(key: string): string {
  return key.slice(0, 8) + "01";
}
