/**
 * Интервальное повторение слов: 1 → 3 → 7 → 14 → 30 дней, дальше интервал растёт по коэффициенту лёгкости.
 * Оценки: 0 «Не знаю» — сброс и повтор через 10 минут; 3 «Трудно» — повтор текущего интервала;
 * 4 «Помню» — следующий шаг; 5 «Легко» — шаг через один.
 * Слово считается выученным (learnedAt) только если его вспомнили после интервала ≥ 7 дней —
 * просмотр карточки или повторение в тот же день изученным слово не делают.
 */
export const SRS_STEPS = [1, 3, 7, 14, 30];
export const ERROR_STEPS = [1, 3, 7, 14];
const DAY = 86_400_000;

export interface WordSrs {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
  learnedAt: number | null;
}

export const GRADES = [
  { grade: 0, label: "Не знаю", color: "#F87171" },
  { grade: 3, label: "Трудно", color: "#FBBF24" },
  { grade: 4, label: "Помню", color: "#34D399" },
  { grade: 5, label: "Легко", color: "#60A5FA" },
] as const;

function stepInterval(stage: number, prevInterval: number, ease: number): number {
  if (stage <= 0) return 1;
  if (stage <= SRS_STEPS.length) return SRS_STEPS[stage - 1];
  return Math.min(365, Math.round(Math.max(prevInterval, 30) * ease));
}

export function reviewSrs(prev: WordSrs, grade: number, now: number): WordSrs {
  let { ease, reps, lapses } = prev;
  const wasInterval = prev.intervalDays;
  let interval: number;
  let dueAt: number;
  if (grade < 3) {
    reps = 0;
    lapses += 1;
    ease = Math.max(1.3, ease - 0.2);
    interval = 0;
    dueAt = now + 10 * 60_000;
  } else {
    if (grade === 3) {
      reps = Math.max(1, reps); // остаёмся на текущем шаге
      ease = Math.max(1.3, ease - 0.15);
    } else if (grade === 4) {
      reps += 1;
    } else {
      reps += 2;
      ease = Math.min(3, ease + 0.1);
    }
    interval = stepInterval(reps, wasInterval, ease);
    if (grade === 3 && reps > SRS_STEPS.length) interval = Math.max(1, Math.round(wasInterval * 0.8));
    dueAt = now + interval * DAY;
  }
  // Выучено — успешное воспоминание после интервала не меньше 7 дней.
  const learnedAt = prev.learnedAt ?? (grade >= 3 && wasInterval >= 7 ? now : null);
  return { ease: Math.round(ease * 100) / 100, intervalDays: interval, reps, lapses, dueAt, learnedAt };
}

export function masteryLabel(w: Pick<WordSrs, "reps" | "learnedAt" | "lapses"> & { lastReviewedAt?: number | null }): { label: string; level: 0 | 1 | 2 | 3 | 4 } {
  if (w.learnedAt) return { label: "Выучено", level: 4 };
  if (!w.lastReviewedAt && w.reps === 0) return { label: "Новое", level: 0 };
  if (w.reps <= 1) return { label: "Изучаю", level: 1 };
  if (w.reps <= 2) return { label: "Закрепляю", level: 2 };
  return { label: "Почти выучено", level: 3 };
}

/** Журнал ошибок: повтор через 1, 3, 7, 14 дней; после верного ответа на 4-м шаге ошибка исправлена. */
export function reviewError(prev: { stage: number }, correct: boolean, now: number): { stage: number; nextReviewAt: number | null; status: "open" | "reviewing" | "fixed"; fixedAt: number | null } {
  if (!correct) return { stage: 0, nextReviewAt: now + ERROR_STEPS[0] * DAY, status: "reviewing", fixedAt: null };
  const stage = prev.stage + 1;
  if (stage >= ERROR_STEPS.length) return { stage, nextReviewAt: null, status: "fixed", fixedAt: now };
  return { stage, nextReviewAt: now + ERROR_STEPS[stage] * DAY, status: "reviewing", fixedAt: null };
}
