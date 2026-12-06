/** Интервальное повторение SM-2 (SuperMemo 2) для словарных карточек. */
export interface SrsState {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  dueAt: number;
  learnedAt: number | null;
}

/** grade: 0 — «Снова», 3 — «Трудно», 4 — «Хорошо», 5 — «Легко». */
export function sm2(prev: SrsState, grade: number, now: number): SrsState {
  const q = Math.max(0, Math.min(5, Math.round(grade)));
  let { ease, intervalDays, reps, lapses } = prev;
  if (q < 3) {
    reps = 0;
    lapses += 1;
    intervalDays = 0;
  } else {
    reps += 1;
    if (reps === 1) intervalDays = 1;
    else if (reps === 2) intervalDays = q === 5 ? 4 : 3;
    else intervalDays = Math.round(intervalDays * ease * (q === 3 ? 0.8 : q === 5 ? 1.3 : 1));
    intervalDays = Math.max(1, Math.min(intervalDays, 365));
  }
  ease = Math.max(1.3, ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  // «Снова» — показать через 10 минут в этой же сессии.
  const dueAt = q < 3 ? now + 10 * 60_000 : now + intervalDays * 86_400_000;
  const learnedAt = prev.learnedAt ?? (reps >= 3 && intervalDays >= 7 ? now : null);
  return { ease: Math.round(ease * 100) / 100, intervalDays, reps, lapses, dueAt, learnedAt };
}

/** Слово считается выученным после 3 успешных повторений подряд с интервалом ≥ 7 дней. */
export function isLearned(w: Pick<SrsState, "learnedAt">) {
  return w.learnedAt !== null;
}
