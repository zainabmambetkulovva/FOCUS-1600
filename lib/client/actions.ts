"use client";
/** Доменные действия приложения поверх локального хранилища. */
import { db } from "./db";
import { getCreds, uuid } from "./device";
import { atomically, live, patch, put, putMany, remove } from "./store";
import { adaptItemForDate, completionIdFor, habitLogIdFor, planIdFor, resolveTemplateId, taskIdFor } from "../schedule";
import { addDays, dateKey, MIN_MS, spanMinutes } from "../time";
import { settingsIdFor } from "./seed";
import { studySubjectFor } from "../defaults";
import type { CompletionStatus, DailyPlan, DailyTask, DayType, Settings, StudySession, VocabularyWord } from "../types";
import { reviewSrs } from "../edu/srs";

export async function getSettings(): Promise<Settings | undefined> {
  const { deviceId } = await getCreds();
  return db().settings.get(settingsIdFor(deviceId));
}

export async function updateSettings(changes: Partial<Settings>) {
  const { deviceId } = await getCreds();
  await patch("settings", settingsIdFor(deviceId), changes);
}

/* ---------- План дня ---------- */

async function templateItems(templateId: string, date?: string) {
  const items = live(await db().scheduleItem.where("templateId").equals(templateId).toArray());
  return date ? items.map((it) => adaptItemForDate(it, date)) : items;
}

/**
 * Гарантирует, что у даты есть материализованный план (снимок задач из шаблона).
 * Снимок делает историю независимой от последующих правок шаблона.
 */
export async function ensureDayPlan(date: string): Promise<DailyPlan | null> {
  const { deviceId } = await getCreds();
  const planId = planIdFor(deviceId, date);
  const existing = await db().dailyPlan.get(planId);
  if (existing && !existing.deletedAt && existing.materialized) return existing;

  const settings = await getSettings();
  const templates = live(await db().scheduleTemplate.toArray()).sort((a, b) => a.sortOrder - b.sortOrder);
  const templateId = resolveTemplateId(date, existing && !existing.deletedAt ? existing : undefined, settings?.weekdayModes, templates);
  const tpl = templates.find((t) => t.id === templateId);
  if (!tpl) return null;
  const items = await templateItems(tpl.id, date);

  let plan: DailyPlan | null = null;
  await atomically(["dailyPlan", "dailyTask"], async () => {
    // Повторная проверка внутри транзакции (защита от двойного создания).
    const again = await db().dailyPlan.get(planId);
    if (again && !again.deletedAt && again.materialized) {
      plan = again;
      return;
    }
    plan = await put("dailyPlan", {
      id: planId,
      date,
      templateId: tpl.id,
      templateName: tpl.name,
      templateCode: tpl.code,
      dayType: again?.dayType ?? "normal",
      materialized: true,
      wakeTime: again?.wakeTime ?? null,
      bedTime: again?.bedTime ?? null,
      socialMinutes: again?.socialMinutes ?? null,
      note: again?.note ?? null,
    });
    await putMany(
      "dailyTask",
      items.map((it) => ({
        id: taskIdFor(planId, it.id),
        planId,
        date,
        title: it.title,
        startMin: it.startMin,
        endMin: it.endMin,
        category: it.category,
        notify: it.notify,
        sortOrder: it.sortOrder,
        source: "template" as const,
        scheduleItemId: it.id,
      })),
    );
  });
  return plan;
}

/** Запланировать режим на будущую дату (без материализации: задачи создадутся в этот день). */
export async function planModeForDate(date: string, templateId: string | null) {
  const { deviceId } = await getCreds();
  const planId = planIdFor(deviceId, date);
  const existing = await db().dailyPlan.get(planId);
  const today = dateKey(Date.now());
  if (date <= today || (existing && existing.materialized && !existing.deletedAt)) {
    if (templateId) await changeDayMode(date, templateId);
    return;
  }
  if (!templateId) {
    if (existing) await remove("dailyPlan", [planId]);
    return;
  }
  const tpl = await db().scheduleTemplate.get(templateId);
  if (!tpl) return;
  await put("dailyPlan", {
    id: planId,
    date,
    templateId,
    templateName: tpl.name,
    templateCode: tpl.code,
    dayType: existing?.dayType ?? "normal",
    materialized: false,
    wakeTime: null,
    bedTime: null,
    socialMinutes: null,
    note: existing?.note ?? null,
  });
}

/** Сменить режим дня: задачи без отметок заменяются, выполненные сохраняются в истории. */
export async function changeDayMode(date: string, templateId: string) {
  const { deviceId } = await getCreds();
  const planId = planIdFor(deviceId, date);
  const tpl = await db().scheduleTemplate.get(templateId);
  if (!tpl) return;
  const existing = await db().dailyPlan.get(planId);
  if (!existing || existing.deletedAt || !existing.materialized) {
    await put("dailyPlan", {
      id: planId,
      date,
      templateId,
      templateName: tpl.name,
      templateCode: tpl.code,
      dayType: existing?.dayType ?? "normal",
      materialized: false,
      wakeTime: existing?.wakeTime ?? null,
      bedTime: existing?.bedTime ?? null,
      socialMinutes: existing?.socialMinutes ?? null,
      note: existing?.note ?? null,
    });
    await ensureDayPlan(date);
    return;
  }
  const items = await templateItems(templateId, date);
  await atomically(["dailyPlan", "dailyTask", "taskCompletion"], async () => {
    const tasks = live(await db().dailyTask.where("planId").equals(planId).toArray());
    const completions = await db().taskCompletion.where("date").equals(date).toArray();
    const closed = new Set(live(completions).map((c) => c.taskId));
    const toRemove = tasks.filter((t) => t.source === "template" && !closed.has(t.id)).map((t) => t.id);
    await remove("dailyTask", toRemove);
    const keepIds = new Set(tasks.filter((t) => closed.has(t.id)).map((t) => t.id));
    await putMany(
      "dailyTask",
      items
        .filter((it) => !keepIds.has(taskIdFor(planId, it.id)))
        .map((it) => ({
          id: taskIdFor(planId, it.id),
          planId,
          date,
          title: it.title,
          startMin: it.startMin,
          endMin: it.endMin,
          category: it.category,
          notify: it.notify,
          sortOrder: it.sortOrder,
          source: "template" as const,
          scheduleItemId: it.id,
        })),
    );
    await patch("dailyPlan", planId, { templateId, templateName: tpl.name, templateCode: tpl.code, materialized: true });
  });
}

export async function setDayType(date: string, dayType: DayType) {
  const plan = await ensureDayPlan(date);
  if (plan) await patch("dailyPlan", plan.id, { dayType });
}

export async function updatePlanFields(date: string, changes: Partial<Pick<DailyPlan, "wakeTime" | "bedTime" | "socialMinutes" | "note">>) {
  const plan = await ensureDayPlan(date);
  if (plan) await patch("dailyPlan", plan.id, changes);
}

/* ---------- Задачи ---------- */

/** Превращает «виртуальную» задачу (план дня ещё не создан) в реальную запись. */
export async function realizeTask(task: DailyTask): Promise<DailyTask> {
  if (!task.id.startsWith("virtual:")) return task;
  const [, date, itemId] = task.id.split(":");
  const plan = await ensureDayPlan(date);
  if (!plan) return task;
  const real = await db().dailyTask.get(taskIdFor(plan.id, itemId));
  return real ?? task;
}

export async function setTaskStatus(task: DailyTask, status: CompletionStatus, extra: { actualMinutes?: number | null; postponedTo?: string | null } = {}) {
  await put("taskCompletion", {
    id: completionIdFor(task.id),
    taskId: task.id,
    date: task.date,
    status,
    at: Date.now(),
    actualMinutes: extra.actualMinutes ?? (status === "done" ? spanMinutes(task.startMin, task.endMin) : null),
    postponedTo: extra.postponedTo ?? null,
    note: null,
  });
}

export async function clearTaskStatus(task: DailyTask) {
  await remove("taskCompletion", [completionIdFor(task.id)]);
}

/** Перенести задачу: сдвиг на N минут сегодня или на завтра (с тем же временем). */
export async function postponeTask(task: DailyTask, by: number | "tomorrow") {
  const dur = spanMinutes(task.startMin, task.endMin);
  if (by === "tomorrow") {
    const tomorrow = addDays(task.date, 1);
    const plan = await ensureDayPlanLight(tomorrow);
    const newId = `${plan.id}:carry:${uuid().slice(0, 8)}`;
    await put("dailyTask", {
      id: newId,
      planId: plan.id,
      date: tomorrow,
      title: task.title,
      startMin: task.startMin,
      endMin: task.endMin,
      category: task.category,
      notify: task.notify,
      sortOrder: task.sortOrder,
      source: "carry",
      scheduleItemId: null,
    });
    await setTaskStatus(task, "postponed", { postponedTo: tomorrow });
    return;
  }
  const start = Math.min(task.startMin + by, 1439);
  await patch("dailyTask", task.id, { startMin: start, endMin: (start + dur) % 1440 });
}

/** План на дату без материализации (для переноса задач на завтра). */
async function ensureDayPlanLight(date: string): Promise<DailyPlan> {
  const { deviceId } = await getCreds();
  const id = planIdFor(deviceId, date);
  const existing = await db().dailyPlan.get(id);
  if (existing && !existing.deletedAt) return existing;
  const settings = await getSettings();
  const templates = live(await db().scheduleTemplate.toArray()).sort((a, b) => a.sortOrder - b.sortOrder);
  const templateId = resolveTemplateId(date, undefined, settings?.weekdayModes, templates);
  const tpl = templates.find((t) => t.id === templateId);
  return put("dailyPlan", {
    id,
    date,
    templateId: tpl?.id ?? null,
    templateName: tpl?.name ?? "",
    templateCode: tpl?.code ?? "",
    dayType: "normal",
    materialized: false,
    wakeTime: null,
    bedTime: null,
    socialMinutes: null,
    note: null,
  });
}

export async function addManualTask(date: string, t: { title: string; startMin: number; endMin: number; category: string; notify: boolean }) {
  const plan = await ensureDayPlan(date);
  if (!plan) return;
  await put("dailyTask", {
    id: `${plan.id}:m:${uuid().slice(0, 8)}`,
    planId: plan.id,
    date,
    ...t,
    sortOrder: 999,
    source: "manual",
    scheduleItemId: null,
  });
}

export async function updateTask(id: string, changes: Partial<DailyTask>) {
  await patch("dailyTask", id, changes);
}

export async function deleteTask(id: string) {
  await remove("dailyTask", [id]);
}

/* ---------- Сессии (таймеры по timestamp'ам) ---------- */

export function sessionElapsedMs(s: Pick<StudySession, "status" | "accumulatedMs" | "lastResumedAt">, now: number): number {
  return s.accumulatedMs + (s.status === "running" && s.lastResumedAt ? Math.max(0, now - s.lastResumedAt) : 0);
}

export async function activeSession(): Promise<StudySession | undefined> {
  const rows = await db().studySession.where("status").anyOf("running", "paused").toArray();
  return live(rows).sort((a, b) => b.startedAt - a.startedAt)[0];
}

export async function startSession(opts: {
  title: string;
  subject: string;
  mode: StudySession["mode"];
  plannedMinutes?: number | null;
  taskId?: string | null;
  topicId?: string | null;
}) {
  const now = Date.now();
  const current = await activeSession();
  if (current) await finishSession(current.id);
  return put("studySession", {
    subject: opts.subject,
    title: opts.title,
    mode: opts.mode,
    taskId: opts.taskId ?? null,
    topicId: opts.topicId ?? null,
    status: "running",
    startedAt: now,
    endedAt: null,
    lastResumedAt: now,
    accumulatedMs: 0,
    plannedMinutes: opts.plannedMinutes ?? null,
    date: dateKey(now),
    questionsAttempted: null,
    questionsCorrect: null,
    notes: null,
  });
}

export async function startTaskSession(task: DailyTask) {
  return startSession({
    title: task.title,
    subject: studySubjectFor(task.category),
    mode: "task",
    plannedMinutes: spanMinutes(task.startMin, task.endMin),
    taskId: task.id,
  });
}

export async function pauseSession(id: string) {
  const s = await db().studySession.get(id);
  if (!s || s.status !== "running") return;
  const now = Date.now();
  await patch("studySession", id, { status: "paused", accumulatedMs: sessionElapsedMs(s, now), lastResumedAt: null });
}

export async function resumeSession(id: string) {
  const s = await db().studySession.get(id);
  if (!s || s.status !== "paused") return;
  await patch("studySession", id, { status: "running", lastResumedAt: Date.now() });
}

/** Завершить сессию. Для фокус-таймера время ограничено запланированным (если приложение было закрыто). */
export async function finishSession(id: string, opts: { capAtPlanned?: boolean; markTaskDone?: boolean } = {}) {
  const s = await db().studySession.get(id);
  if (!s || (s.status !== "running" && s.status !== "paused")) return;
  const now = Date.now();
  let elapsed = sessionElapsedMs(s, now);
  let endedAt = now;
  if (opts.capAtPlanned && s.plannedMinutes) {
    const planned = s.plannedMinutes * MIN_MS;
    if (elapsed > planned) {
      endedAt = now - (elapsed - planned);
      elapsed = planned;
    }
  }
  await patch("studySession", id, { status: "completed", accumulatedMs: elapsed, endedAt, lastResumedAt: null });
  if (opts.markTaskDone && s.taskId) {
    const task = await db().dailyTask.get(s.taskId);
    if (task) await setTaskStatus(task, "done", { actualMinutes: Math.round(elapsed / MIN_MS) });
  }
}

export async function cancelSession(id: string) {
  await patch("studySession", id, { status: "cancelled", endedAt: Date.now(), lastResumedAt: null });
}

export async function logManualSession(o: {
  subject: string;
  title: string;
  minutes: number;
  date: string;
  questionsAttempted?: number | null;
  questionsCorrect?: number | null;
  topicId?: string | null;
  notes?: string | null;
}) {
  const now = Date.now();
  await put("studySession", {
    subject: o.subject,
    title: o.title,
    mode: "manual",
    taskId: null,
    topicId: o.topicId ?? null,
    status: "completed",
    startedAt: now - o.minutes * MIN_MS,
    endedAt: now,
    lastResumedAt: null,
    accumulatedMs: o.minutes * MIN_MS,
    plannedMinutes: o.minutes,
    date: o.date,
    questionsAttempted: o.questionsAttempted ?? null,
    questionsCorrect: o.questionsCorrect ?? null,
    notes: o.notes ?? null,
  });
}

/* ---------- Привычки ---------- */

export async function setHabit(habitId: string, date: string, status: "done" | "missed" | "excused" | null) {
  const id = habitLogIdFor(habitId, date);
  if (status === null) {
    await remove("habitLog", [id]);
    return;
  }
  await put("habitLog", { id, habitId, date, status });
}

/* ---------- Словарь ---------- */

export async function reviewWord(word: VocabularyWord, grade: number, mode: string | null = null) {
  const now = Date.now();
  const next = reviewSrs(word, grade, now);
  await atomically(["vocabularyWord", "vocabularyReview"], async () => {
    await patch("vocabularyWord", word.id, { ...next, lastReviewedAt: now });
    await put("vocabularyReview", {
      wordId: word.id,
      grade,
      mode,
      reviewedAt: now,
      date: dateKey(now),
      intervalAfter: next.intervalDays,
    });
  });
}
