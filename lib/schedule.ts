/**
 * Чистая логика расписания: выбор режима на дату, материализация задач дня,
 * построение абсолютной временной шкалы с учётом перехода через полночь.
 * Используется и клиентом (экран «Сегодня»), и сервером (планировщик уведомлений).
 */
import { addDays, atMinute, spanMinutes, weekdayOf, MIN_MS } from "./time";

export interface TemplateLike {
  id: string;
  code: string;
  name: string;
  deletedAt?: number | Date | null;
}

export interface ItemLike {
  id: string;
  templateId: string;
  title: string;
  startMin: number;
  endMin: number;
  category: string;
  notify: boolean;
  sortOrder: number;
  deletedAt?: number | Date | null;
}

export interface PlanLike {
  id: string;
  date: string;
  templateId: string | null;
  dayType: string;
  materialized: boolean;
  deletedAt?: number | Date | null;
}

export interface TaskLike {
  id: string;
  date: string;
  title: string;
  startMin: number;
  endMin: number;
  category: string;
  notify: boolean;
  sortOrder: number;
  deletedAt?: number | Date | null;
}

export const planIdFor = (deviceId: string, date: string) => `${deviceId}:${date}`;
export const taskIdFor = (planId: string, itemId: string) => `${planId}:${itemId}`;
export const completionIdFor = (taskId: string) => `${taskId}:c`;
export const habitLogIdFor = (habitId: string, date: string) => `${habitId}:${date}`;

const alive = <T extends { deletedAt?: number | Date | null }>(x: T) => !x.deletedAt;

/** Какой шаблон действует в дату: явный план → режим дня недели → первый доступный. */
export function resolveTemplateId(
  date: string,
  plan: PlanLike | undefined,
  weekdayModes: Record<string, string> | null | undefined,
  templates: TemplateLike[],
): string | null {
  const live = templates.filter(alive);
  if (plan && !plan.deletedAt && plan.templateId && live.some((t) => t.id === plan.templateId)) return plan.templateId;
  const wd = String(weekdayOf(date));
  const byWeekday = weekdayModes?.[wd];
  if (byWeekday && live.some((t) => t.id === byWeekday)) return byWeekday;
  return live[0]?.id ?? null;
}

/**
 * Образовательная программа по дням недели (применяется при создании задач дня из шаблона):
 * — «Турецкий / китайский» (language): Пн, Ср, Пт — турецкий; Вт, Чт, Сб — китайский;
 * — воскресенье: новых тем нет — учебные пункты становятся повторением, работой над ошибками и отчётами.
 */
export function adaptItemForDate<T extends { title: string; category: string }>(item: T, date: string): T {
  const wd = weekdayOf(date);
  const c = item.category;
  if (wd === 0) {
    const sunday: Record<string, { title: string; category?: string }> = {
      math: { title: "Mathematics: работа над ошибками и отчёт" },
      sat: { title: "Mathematics: работа над ошибками и отчёт", category: "math" },
      sat_math: { title: "Mathematics: работа над ошибками и отчёт", category: "math" },
      english: { title: "Повторение английского и отчёт" },
      sat_rw: { title: "Повторение английского и отчёт", category: "english" },
      language: { title: "Отчёты: турецкий и китайский языки", category: "review" },
      turkish: { title: "Турецкий: повторение и отчёт" },
      chinese: { title: "Китайский: повторение и отчёт" },
      cpp: { title: "C++: повторение и отчёт" },
      vocab: { title: "Повторение изученных слов" },
      sat_vocab: { title: "Повторение изученных слов", category: "vocab" },
      review: { title: "Анализ недели и план следующей недели", category: "weekly_report" },
    };
    const m = sunday[c];
    return m ? { ...item, title: m.title, category: m.category ?? c } : item;
  }
  if (c === "language") {
    const turkish = wd === 1 || wd === 3 || wd === 5;
    return { ...item, title: turkish ? "Турецкий язык (Turkish)" : "Китайский язык (Chinese)", category: turkish ? "turkish" : "chinese" };
  }
  return item;
}

/** Задачи дня: из снимка (если план материализован) или из шаблона. */
export function effectiveTasks(
  date: string,
  plan: PlanLike | undefined,
  tasks: TaskLike[],
  templateId: string | null,
  items: ItemLike[],
): TaskLike[] {
  if (plan && plan.materialized && !plan.deletedAt) {
    return tasks.filter((t) => alive(t) && t.date === date).sort(byStart);
  }
  const extra = tasks.filter((t) => alive(t) && t.date === date);
  const fromTemplate: TaskLike[] = items
    .filter((it) => alive(it) && it.templateId === templateId)
    .map((it) => adaptItemForDate(it, date))
    .map((it) => ({
      id: `virtual:${date}:${it.id}`,
      date,
      title: it.title,
      startMin: it.startMin,
      endMin: it.endMin,
      category: it.category,
      notify: it.notify,
      sortOrder: it.sortOrder,
    }));
  return [...fromTemplate, ...extra].sort(byStart);
}

export function byStart(a: { startMin: number; sortOrder: number }, b: { startMin: number; sortOrder: number }) {
  return a.startMin - b.startMin || a.sortOrder - b.sortOrder;
}

export interface TimelineEntry<T extends TaskLike = TaskLike> {
  task: T;
  start: number; // абсолютное время ms
  end: number;
}

/** Абсолютные интервалы для задач дня (задача, переходящая полночь, заканчивается на следующий день). */
export function toTimeline<T extends TaskLike>(date: string, tasks: T[]): TimelineEntry<T>[] {
  return tasks.map((task) => {
    const start = atMinute(date, task.startMin);
    return { task, start, end: start + spanMinutes(task.startMin, task.endMin) * MIN_MS };
  });
}

/**
 * Текущее и следующее занятие. Учитывает задачи вчерашнего дня, которые ещё идут
 * (например, «Сон» 22:00–06:40), и первые задачи завтрашнего дня.
 */
export function currentAndNext<T extends TaskLike>(
  now: number,
  days: { date: string; tasks: T[] }[],
): { current: TimelineEntry<T> | null; next: TimelineEntry<T> | null; all: TimelineEntry<T>[] } {
  const all = days.flatMap((d) => toTimeline(d.date, d.tasks)).sort((a, b) => a.start - b.start);
  let current: TimelineEntry<T> | null = null;
  for (const e of all) {
    if (e.start <= now && now < e.end) {
      // При пересечениях выбираем начавшееся позже (более конкретное).
      if (!current || e.start >= current.start) current = e;
    }
  }
  const next = all.find((e) => e.start > now && (!current || e.start >= current.start)) ?? null;
  return { current, next, all };
}

export function neighbourDates(today: string) {
  return { yesterday: addDays(today, -1), today, tomorrow: addDays(today, 1) };
}

/** Проверка пересечений задач в шаблоне (для подсказок в редакторе). */
export function findOverlaps(items: { id: string; startMin: number; endMin: number }[]): Set<string> {
  const out = new Set<string>();
  const iv = items.map((it) => {
    const s = it.startMin;
    const e = s + spanMinutes(it.startMin, it.endMin);
    return { id: it.id, s, e };
  });
  for (let a = 0; a < iv.length; a++) {
    for (let c = a + 1; c < iv.length; c++) {
      const x = iv[a];
      const y = iv[c];
      const overlap = (p: typeof x, q: typeof x) =>
        (p.s < q.e && q.s < p.e) || (p.s < q.e + 1440 && q.s + 1440 < p.e) || (p.s + 1440 < q.e && q.s < p.e + 1440);
      if (overlap(x, y)) {
        out.add(x.id);
        out.add(y.id);
      }
    }
  }
  return out;
}
