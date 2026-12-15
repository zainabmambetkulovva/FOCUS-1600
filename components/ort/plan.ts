"use client";
import { buildPlan, type PlanStep } from "@/lib/ort/plan";
import type { MasteryResult } from "@/lib/ort/mastery";
import type { OrtCatalog } from "@/lib/client/ort";
import type { StudentProfile, TopicMasteryRecord } from "@/lib/types";

export function routeFor(catalog: OrtCatalog, profile: StudentProfile | undefined, mastery: Map<string, TopicMasteryRecord>, diagnosticDone: boolean, now: number, limit?: number): PlanStep[] {
  const lessonByTopic = new Map<string, string>();
  for (const l of catalog.lessons) if (!lessonByTopic.has(l.topicId)) lessonByTopic.set(l.topicId, l.id);
  const m = new Map<string, MasteryResult>([...mastery.values()].map((r) => [r.topicId, r as unknown as MasteryResult]));
  return buildPlan({
    topics: catalog.topics.map((t, i) => ({ ...t, order: i })),
    mastery: m,
    subjects: ["main", "state", ...(profile?.ortSubjects ?? [])],
    lessonByTopic,
    diagnosticDone,
    now,
    limit,
  });
}
