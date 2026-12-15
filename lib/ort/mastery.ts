/**
 * Уровень освоения темы 0–100 — только из реальных ответов ученика.
 * Учитываются: правильность, сложность задания, число попыток, подсказки, повторные тесты и давность.
 * Без ответов тема имеет статус «не проверено» (а не 0% и не выдуманную оценку).
 */

export interface Evidence {
  topicId: string;
  correct: boolean;
  difficulty: number;
  hint: boolean;
  at: number;
  /** test — задание теста (проверено на сервере), practice — упражнение урока. */
  source: "test" | "practice";
  /** Номер попытки для упражнения (1 — с первого раза). */
  attempt?: number;
}

export type MasteryStatus = "untested" | "weak" | "developing" | "mastered";

export interface MasteryResult {
  topicId: string;
  mastery: number;
  evidence: number;
  status: MasteryStatus;
  lastSuccessAt: number | null;
  lastActivityAt: number | null;
  reviewStage: number;
  nextReviewAt: number | null;
}

const DAY = 86_400_000;
/** Интервалы повторения (дни) по ступеням. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30];
/** Априорная оценка и её «вес»: при малом числе ответов уровень остаётся осторожным. */
const PRIOR = 0.3;
const PRIOR_WEIGHT = 2;
/** Полураспад давности: ответ месячной давности весит вдвое меньше свежего. */
const HALF_LIFE_DAYS = 30;

const clampD = (d: number) => Math.min(3, Math.max(1, Math.round(d) || 2));
const dayKey = (ms: number) => Math.floor(ms / DAY);

export function topicMastery(topicId: string, events: Evidence[], now: number): MasteryResult {
  const ev = events.filter((e) => e.topicId === topicId).sort((a, b) => a.at - b.at);
  if (!ev.length) return { topicId, mastery: 0, evidence: 0, status: "untested", lastSuccessAt: null, lastActivityAt: null, reviewStage: 0, nextReviewAt: null };

  let num = PRIOR * PRIOR_WEIGHT;
  let den = PRIOR_WEIGHT;
  for (const e of ev) {
    const d = clampD(e.difficulty);
    const ageDays = Math.max(0, (now - e.at) / DAY);
    let w = Math.pow(0.5, ageDays / HALF_LIFE_DAYS) * (e.source === "test" ? 1 : 0.6);
    // Повторная попытка того же упражнения весит меньше: верный ответ со второго раза — не то же самое.
    if (e.source === "practice" && (e.attempt ?? 1) > 1) w *= 0.5;
    if (e.correct) {
      // Верный ответ на лёгкое задание даёт меньше уверенности, чем на сложное; подсказка — вдвое меньше.
      const strength = [0, 0.8, 1, 1.2][d] * (e.hint ? 0.5 : 1);
      num += w * Math.min(1, strength);
      den += w;
    } else {
      // Ошибка в лёгком задании указывает на пробел в базе — весит больше.
      den += w * [0, 1.3, 1, 0.8][d];
    }
  }
  const mastery = Math.max(0, Math.min(100, Math.round((num / den) * 100)));

  // Ступень повторения: верный ответ в новый день — ступень выше, ошибка — сброс.
  let stage = 0;
  let lastSuccess: number | null = null;
  let lastSuccessDay = -1;
  let lastWrong: number | null = null;
  for (const e of ev) {
    if (e.correct && !e.hint) {
      if (dayKey(e.at) !== lastSuccessDay) {
        if (lastSuccessDay >= 0) stage = Math.min(REVIEW_INTERVALS.length - 1, stage + 1);
        lastSuccessDay = dayKey(e.at);
      }
      lastSuccess = e.at;
    } else if (!e.correct) {
      stage = 0;
      lastSuccessDay = -1;
      lastWrong = e.at;
    }
  }
  const status: MasteryStatus = mastery >= 80 && ev.length >= 3 ? "mastered" : mastery >= 50 ? "developing" : "weak";
  // После ошибки отсчёт идёт от неё: повторить тему на следующий день.
  const base = lastWrong !== null && lastSuccess !== null && lastWrong > lastSuccess ? lastWrong : lastSuccess;
  const nextReviewAt = base !== null && mastery >= 50 ? base + REVIEW_INTERVALS[stage] * DAY : null;
  return { topicId, mastery, evidence: ev.length, status, lastSuccessAt: lastSuccess, lastActivityAt: ev[ev.length - 1].at, reviewStage: stage, nextReviewAt };
}

export function computeAllMastery(events: Evidence[], now: number): Map<string, MasteryResult> {
  const ids = [...new Set(events.map((e) => e.topicId))];
  return new Map(ids.map((id) => [id, topicMastery(id, events, now)]));
}

export const STATUS_LABEL: Record<MasteryStatus, { ru: string; ky: string }> = {
  untested: { ru: "не проверено", ky: "текшерилген эмес" },
  weak: { ru: "слабая тема", ky: "алсыз тема" },
  developing: { ru: "в процессе", ky: "өздөштүрүлүүдө" },
  mastered: { ru: "освоено", ky: "өздөштүрүлдү" },
};
