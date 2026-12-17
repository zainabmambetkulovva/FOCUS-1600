"use client";
import { live, patch, put, putMany } from "./store";
import { uuid } from "./device";
import { SAT_TOPICS, starterVocabRecords, templateItemsAsMinutes } from "../defaults";
import { buildStarterTemplates, STARTER_HABITS, STARTER_WEEKDAY_CODES, type StudySubjectId } from "../starter";
import { db } from "./db";
import { CPP_CURRICULUM } from "../cpp-curriculum";
import type { CppProgress } from "../types";

export const settingsIdFor = (deviceId: string) => `${deviceId}:settings`;

/**
 * Начальные данные для нового устройства: только общая структура, без личного расписания
 * и без вымышленных результатов. Режимы дня создаются при регистрации из выбранных предметов
 * (applyStarterSchedule), ученик меняет их в «Расписании».
 */
export async function seedLocal(deviceId: string) {
  const now = Date.now();
  const weekdayModes: Record<string, string> = {};

  await put("settings", {
    id: settingsIdFor(deviceId),
    wakeTime: "07:00",
    bedTime: "22:30",
    theme: "dark",
    notificationsEnabled: true,
    notifyLeadMinutes: 5,
    notifyAtStart: true,
    soundEnabled: true,
    satExamDate: null,
    satTargetScore: 1600,
    cppGoal: "",
    dailyStudyGoalMinutes: 90,
    weekdayModes,
  });

  await putMany(
    "habit",
    STARTER_HABITS.map((h, i) => ({ id: uuid(), key: h.key, title: h.title, appliesTo: h.appliesTo, sortOrder: i, active: true })),
  );

  await putMany(
    "satTopic",
    SAT_TOPICS.map((t, i) => ({
      id: uuid(),
      section: t.section,
      domain: t.domain,
      name: t.name,
      status: "not_started" as const,
      mastery: 0,
      notes: null,
      sortOrder: i,
    })),
  );

  await seedCpp();

  await putMany(
    "vocabularyWord",
    starterVocabRecords(now).map((w) => ({ id: uuid(), ...w })),
  );
}

/** Темы C++ без начального прогресса: прогресс появляется только после реальных занятий и тестов. */
export async function seedCpp() {
  const topics = await putMany(
    "cppTopic",
    CPP_CURRICULUM.map((c, i) => ({ id: uuid(), slug: c.slug, sortOrder: i + 1, title: c.title })),
  );
  await putMany(
    "cppProgress",
    topics.map((t): Omit<CppProgress, "updatedAt" | "deletedAt"> => ({
      id: `${t.id}:p`,
      topicId: t.id,
      status: "not_started",
      theoryDone: false,
      notebookDone: false,
      practiceDone: [],
      testScore: null,
      testAttempts: 0,
      passedAt: null,
      verification: null,
      notes: null,
      source: "app",
    })),
  );
}

/**
 * Стартовое расписание из выбранных предметов. Создаётся, только если у ученика ещё нет ни одного режима дня
 * (существующее расписание никогда не перезаписывается).
 */
export async function applyStarterSchedule(deviceId: string, subjects: StudySubjectId[]): Promise<boolean> {
  if (live(await db().scheduleTemplate.toArray()).length > 0) return false;
  const templates = buildStarterTemplates(subjects);
  const ids: Record<string, string> = {};
  await putMany(
    "scheduleTemplate",
    templates.map((t, i) => {
      const id = uuid();
      ids[t.code] = id;
      return { id, code: t.code, name: t.name, description: t.description, color: t.color, hasSchool: t.hasSchool, hasWork: t.hasWork, isWeekend: t.isWeekend, sortOrder: i };
    }),
  );
  await putMany(
    "scheduleItem",
    templates.flatMap((t) => templateItemsAsMinutes(t).map((it) => ({ id: uuid(), templateId: ids[t.code], ...it }))),
  );
  const weekdayModes: Record<string, string> = {};
  for (const [wd, code] of Object.entries(STARTER_WEEKDAY_CODES)) weekdayModes[wd] = ids[code];
  if (await db().settings.get(settingsIdFor(deviceId))) await patch("settings", settingsIdFor(deviceId), { weekdayModes });
  return true;
}
