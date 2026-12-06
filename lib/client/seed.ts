"use client";
import { putMany, put } from "./store";
import { uuid } from "./device";
import { DEFAULT_HABITS, DEFAULT_TEMPLATES, DEFAULT_WEEKDAY_CODES, SAT_TOPICS, STARTER_VOCAB, templateItemsAsMinutes } from "../defaults";
import { CPP_CURRICULUM } from "../cpp-curriculum";
import type { CppProgress } from "../types";

export const settingsIdFor = (deviceId: string) => `${deviceId}:settings`;

/** Начальные данные для нового устройства (только реальная структура, без вымышленных результатов). */
export async function seedLocal(deviceId: string) {
  const now = Date.now();

  const templateIds: Record<string, string> = {};
  await putMany(
    "scheduleTemplate",
    DEFAULT_TEMPLATES.map((t, i) => {
      const id = uuid();
      templateIds[t.code] = id;
      return {
        id,
        code: t.code,
        name: t.name,
        description: t.description,
        color: t.color,
        hasSchool: t.hasSchool,
        hasWork: t.hasWork,
        isWeekend: t.isWeekend,
        sortOrder: i,
      };
    }),
  );
  await putMany(
    "scheduleItem",
    DEFAULT_TEMPLATES.flatMap((t) =>
      templateItemsAsMinutes(t).map((it) => ({ id: uuid(), templateId: templateIds[t.code], ...it })),
    ),
  );

  const weekdayModes: Record<string, string> = {};
  for (const [wd, code] of Object.entries(DEFAULT_WEEKDAY_CODES)) weekdayModes[wd] = templateIds[code];

  await put("settings", {
    id: settingsIdFor(deviceId),
    wakeTime: "06:40",
    bedTime: "22:00",
    theme: "dark",
    notificationsEnabled: true,
    notifyLeadMinutes: 5,
    notifyAtStart: true,
    soundEnabled: true,
    satExamDate: null,
    satTargetScore: 1600,
    cppGoal: "Senior C++ Developer",
    dailyStudyGoalMinutes: 90,
    weekdayModes,
  });

  await putMany(
    "habit",
    DEFAULT_HABITS.map((h, i) => ({ id: uuid(), key: h.key, title: h.title, appliesTo: h.appliesTo, sortOrder: i, active: true })),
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
    STARTER_VOCAB.map((w) => ({
      id: uuid(),
      word: w.word,
      definition: w.definition,
      translation: w.translation,
      example: w.example,
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      dueAt: now,
      learnedAt: null,
    })),
  );
}

/**
 * Темы C++. Стартовый прогресс 4%: тема 1 «Основы синтаксиса» засчитана как начальный уровень,
 * темы 2–3 в процессе (последняя изученная тема — ввод данных через cin).
 */
export async function seedCpp() {
  const topics = await putMany(
    "cppTopic",
    CPP_CURRICULUM.map((c, i) => ({ id: uuid(), slug: c.slug, sortOrder: i + 1, title: c.title })),
  );
  await putMany(
    "cppProgress",
    topics.map((t): Omit<CppProgress, "updatedAt" | "deletedAt"> => {
      const base = {
        id: `${t.id}:p`,
        topicId: t.id,
        status: "not_started" as CppProgress["status"],
        theoryDone: false,
        notebookDone: false,
        practiceDone: [] as number[],
        testScore: null as number | null,
        testAttempts: 0,
        passedAt: null as number | null,
        verification: null as string | null,
        notes: null as string | null,
        source: "app" as CppProgress["source"],
      };
      if (t.slug === "syntax") {
        return {
          ...base,
          status: "passed",
          theoryDone: true,
          notebookDone: true,
          practiceDone: [0, 1, 2],
          passedAt: Date.now(),
          verification: "Начальный уровень: тема изучена до начала работы с приложением (4% плана).",
          source: "initial",
        };
      }
      if (t.slug === "variables") {
        return { ...base, status: "learning", theoryDone: true, notes: "Изучено до начала работы с приложением — подтвердите тестом." };
      }
      if (t.slug === "io") {
        return {
          ...base,
          status: "learning",
          notes: "Последняя изученная тема: ввод данных с клавиатуры через cin. Следующий шаг — getline и проверка ввода.",
        };
      }
      return base;
    }),
  );
}
