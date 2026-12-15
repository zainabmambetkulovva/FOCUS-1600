"use client";
import { db, getMeta, setMeta } from "./db";
import { decodeRecoveryKey, getCreds, saveCreds, uuid } from "./device";
import { seedCpp, seedLocal } from "./seed";
import { api, register, startSyncLoop, syncNow, ApiError } from "./sync";
import { putMany } from "./store";
import { SAT_TOPICS, starterVocabRecords } from "../defaults";
import { ensureDayPlan } from "./actions";
import { recordTurkishInitialDiagnostic, regradeErrorJournal, upgradeLegacyTemplates } from "./edu";
import { dateKey } from "../time";

let booted: Promise<void> | null = null;

/** Первый запуск: ключ устройства → регистрация (если онлайн) → загрузка или создание начальных данных. */
export function bootstrap(): Promise<void> {
  if (!booted) booted = doBootstrap();
  return booted;
}

async function doBootstrap() {
  const creds = await getCreds();
  if (!(await getMeta<boolean>("seeded"))) {
    let existedOnServer = false;
    if (navigator.onLine && !navigator.webdriver) {
      try {
        const r = await register(creds);
        existedOnServer = !r.created;
        if (existedOnServer) await syncNow();
      } catch {
        /* офлайн или сервер недоступен — продолжим локально */
      }
    }
    const hasTemplates = await db().scheduleTemplate.count();
    if (!hasTemplates) await seedLocal(creds.deviceId);
    await setMeta("seeded", true);
  }
  await upgradeLegacyTemplates().catch((e) => console.warn("upgradeLegacyTemplates", e));
  await recordTurkishInitialDiagnostic().catch((e) => console.warn("trInitialDiag", e));
  await regradeErrorJournal().catch((e) => console.warn("regradeErrorJournal", e));
  await ensureDayPlan(dateKey(Date.now())).catch((e) => console.warn("ensureDayPlan", e));
  startSyncLoop();
}

/** Восстановление на новом устройстве по ключу восстановления: заменяет локальные данные данными из PostgreSQL. */
export async function restoreFromRecoveryKey(key: string) {
  const creds = decodeRecoveryKey(key);
  if (!creds) throw new Error("Неверный формат ключа восстановления");
  const old = await getCreds();
  if (old.deviceId === creds.deviceId) throw new Error("Это ключ текущего устройства");
  // Проверяем, что такое устройство действительно существует (а не создаём новое по опечатке).
  await api("/api/device", {}, creds).catch((e) => {
    if (e instanceof ApiError && e.status === 401) throw new Error("Ключ не найден на сервере");
    throw e;
  });
  // Удаляем осиротевшее временное устройство на сервере (если оно было зарегистрировано).
  await api("/api/device", { method: "DELETE" }, old).catch(() => undefined);
  await wipeLocal();
  await saveCreds(creds);
  await setMeta("registered", true);
  await syncNow();
  if (!(await db().scheduleTemplate.count())) await seedLocal(creds.deviceId);
  await setMeta("seeded", true);
}

export async function wipeLocal() {
  const d = db();
  await d.transaction("rw", d.tables, async () => {
    for (const t of d.tables) {
      if (t.name === "meta") continue;
      await t.clear();
    }
  });
  const keep = await d.meta.get("device");
  await d.meta.clear();
  if (keep) await d.meta.put(keep);
}

/** Сброс прогресса: сервер удаляет данные, клиент очищает их локально и создаёт стартовую структуру заново. */
export async function resetProgressEverywhere() {
  await api("/api/reset", { method: "POST", body: JSON.stringify({ confirm: "СБРОС" }) });
  const d = db();
  const tables = [
    d.vocabularyReview, d.vocabularyWord, d.taskCompletion, d.dailyTask, d.dailyPlan, d.studySession,
    d.errorJournal, d.satResult, d.satTopic, d.cppProgress, d.cppTopic, d.habitLog, d.outbox,
    d.lessonProgress, d.assessmentAttempt, d.exerciseAttempt, d.skillProgress, d.weeklyReport,
    d.ortAttempt, d.ortPractice, d.topicMastery,
  ];
  await d.transaction("rw", tables, async () => {
    for (const t of tables) await t.clear();
  });
  // Пересоздаём темы SAT, C++ и словарь (без вымышленных результатов).
  await putMany(
    "satTopic",
    SAT_TOPICS.map((t, i) => ({ id: uuid(), section: t.section, domain: t.domain, name: t.name, status: "not_started" as const, mastery: 0, notes: null, sortOrder: i })),
  );
  await seedCpp();
  await putMany(
    "vocabularyWord",
    starterVocabRecords(Date.now()).map((w) => ({ id: uuid(), ...w })),
  );
  await ensureDayPlan(dateKey(Date.now()));
  await syncNow();
}
