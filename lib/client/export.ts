"use client";
import { db, table } from "./db";
import { live, putMany } from "./store";
import { ENTITY_ORDER, ENTITY_SPECS, isServerOnly, type EntityName } from "../entities";
import type { EntityTypes } from "../types";
import { dateKey, spanMinutes } from "../time";
import { productiveMinutesByDate, studyMinutesByDate } from "../metrics";

export async function exportAllJson() {
  const data: Partial<Record<EntityName, unknown[]>> = {};
  for (const e of ENTITY_ORDER) data[e] = live(await table(e).toArray());
  return { app: "FOCUS 1600", format: 1, exportedAt: new Date().toISOString(), data };
}

/** Скачать файл. В установленном PWA на iOS используется системное меню «Поделиться», если оно доступно. */
export async function downloadFile(name: string, content: string | Blob, mime: string) {
  const blob = typeof content === "string" ? new Blob([content], { type: mime }) : content;
  const file = new File([blob], name, { type: mime });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
  if (standalone && nav.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return "﻿" + [cols.join(","), ...rows.map((r) => cols.map((c) => csvEscape(r[c])).join(","))].join("\n");
}

/** Ежедневная сводка для CSV. */
export async function dailySummaryRows() {
  const d = db();
  const [plans, tasks, comps, sessions, reviews, habits, logs] = await Promise.all([
    d.dailyPlan.toArray(),
    d.dailyTask.toArray(),
    d.taskCompletion.toArray(),
    d.studySession.toArray(),
    d.vocabularyReview.toArray(),
    d.habit.toArray(),
    d.habitLog.toArray(),
  ]);
  const now = Date.now();
  const lt = live(tasks);
  const lc = live(comps);
  const ls = live(sessions);
  const study = studyMinutesByDate(ls, lt, lc, now);
  const prod = productiveMinutesByDate(ls, lt, lc, now);
  const noReels = live(habits).find((h) => h.key === "no_reels");
  const dates = new Set([...live(plans).map((p) => p.date), ...study.keys()]);
  const today = dateKey(now);
  return [...dates]
    .filter((x) => x <= today)
    .sort()
    .map((date) => {
      const plan = live(plans).find((p) => p.date === date);
      const dayTasks = lt.filter((t) => t.date === date && t.category !== "sleep");
      const done = dayTasks.filter((t) => lc.some((c) => c.taskId === t.id && c.status === "done")).length;
      const s = study.get(date);
      return {
        date,
        mode: plan?.templateCode ?? "",
        day_type: plan?.dayType ?? "",
        tasks_total: dayTasks.length,
        tasks_done: done,
        plan_percent: dayTasks.length ? Math.round((done / dayTasks.length) * 100) : "",
        planned_minutes: dayTasks.reduce((a, t) => a + spanMinutes(t.startMin, t.endMin), 0),
        math_minutes: Math.round(s?.math ?? 0),
        english_minutes: Math.round(s?.english ?? 0),
        turkish_minutes: Math.round(s?.turkish ?? 0),
        chinese_minutes: Math.round(s?.chinese ?? 0),
        cpp_minutes: Math.round(s?.cpp ?? 0),
        productive_minutes: Math.round(prod.get(date) ?? 0),
        words_reviewed: live(reviews).filter((r) => r.date === date).length,
        social_minutes: plan?.socialMinutes ?? "",
        no_reels: noReels ? live(logs).find((l) => l.habitId === noReels.id && l.date === date)?.status ?? "" : "",
        wake_time: plan?.wakeTime ?? "",
        bed_time: plan?.bedTime ?? "",
      };
    });
}

export async function sessionRows() {
  const sessions = live(await db().studySession.toArray()).sort((a, b) => a.startedAt - b.startedAt);
  return sessions.map((s) => ({
    date: s.date,
    subject: s.subject,
    title: s.title,
    mode: s.mode,
    status: s.status,
    minutes: Math.round(s.accumulatedMs / 60000),
    questions: s.questionsAttempted ?? "",
    correct: s.questionsCorrect ?? "",
    started_at: new Date(s.startedAt).toISOString(),
  }));
}

/* ---------- Зашифрованная резервная копия (AES-GCM + PBKDF2) ---------- */

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(pass: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt as BufferSource, iterations: 310_000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export async function encryptBackup(obj: unknown, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt);
  const bytes = enc.encode(JSON.stringify(obj));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, bytes as BufferSource));
  return JSON.stringify({ app: "FOCUS 1600", encrypted: true, v: 1, kdf: "PBKDF2-SHA256-310000", salt: b64(salt), iv: b64(iv), data: b64(ct) });
}

export async function decryptBackup(text: string, pass: string) {
  const o = JSON.parse(text) as { salt: string; iv: string; data: string };
  const key = await deriveKey(pass, unb64(o.salt));
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv) as BufferSource }, key, unb64(o.data) as BufferSource);
  return JSON.parse(dec.decode(pt));
}

/**
 * Импорт резервной копии в локальную базу. Записи ставятся в очередь синхронизации
 * (id сохраняются → повторный импорт не создаёт дублей). Настройки привязываются к текущему устройству.
 */
export async function importBackup(obj: unknown, deviceId: string) {
  const root = obj as { app?: string; data?: Record<string, unknown[]> };
  if (root?.app !== "FOCUS 1600" || !root.data) throw new Error("Это не резервная копия FOCUS 1600");
  let count = 0;
  const data = remapDayIds(root.data, deviceId);
  for (const entity of ENTITY_ORDER) {
    if (isServerOnly(entity)) continue; // попытки ОРТ проверяет и хранит сервер — из файла их не восстановить
    const rows = data[entity];
    if (!Array.isArray(rows)) continue;
    const fields = Object.keys(ENTITY_SPECS[entity].fields);
    const clean = rows
      .filter((r): r is Record<string, unknown> => !!r && typeof r === "object" && typeof (r as { id?: unknown }).id === "string")
      .map((r) => {
        const o: Record<string, unknown> = { id: entity === "settings" ? `${deviceId}:settings` : r.id };
        for (const f of fields) o[f] = r[f] ?? null;
        return o;
      });
    if (!clean.length) continue;
    await putMany(entity, clean as unknown as Omit<EntityTypes[typeof entity], "updatedAt" | "deletedAt">[]);
    count += clean.length;
  }
  return count;
}

/** Детерминированные id планов дня содержат deviceId — при импорте на другое устройство переписываем их. */
function remapDayIds(data: Record<string, unknown[]>, deviceId: string): Record<string, unknown[]> {
  const planMap = new Map<string, string>();
  const taskMap = new Map<string, string>();
  const plans = ((data.dailyPlan ?? []) as Record<string, unknown>[]).map((p) => {
    const nid = `${deviceId}:${p.date as string}`;
    planMap.set(p.id as string, nid);
    return { ...p, id: nid };
  });
  const tasks = ((data.dailyTask ?? []) as Record<string, unknown>[]).map((t) => {
    const oldPlan = t.planId as string;
    const newPlan = planMap.get(oldPlan) ?? oldPlan;
    const oldId = t.id as string;
    const nid = oldId.startsWith(oldPlan) ? newPlan + oldId.slice(oldPlan.length) : oldId;
    taskMap.set(oldId, nid);
    return { ...t, id: nid, planId: newPlan };
  });
  const comps = ((data.taskCompletion ?? []) as Record<string, unknown>[]).map((c) => {
    const tid = taskMap.get(c.taskId as string) ?? (c.taskId as string);
    return { ...c, id: `${tid}:c`, taskId: tid };
  });
  return { ...data, dailyPlan: plans, dailyTask: tasks, taskCompletion: comps };
}
