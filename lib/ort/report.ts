/**
 * Проверка попытки и отчёт. Чистые функции (без базы): их использует сервер и тесты.
 * Все цифры отчёта вычисляются только из ответов ученика — никаких оценок «на глаз».
 */
import type { OrtAnswer, OrtGroupResult, OrtReport, OrtReviewItem } from "./types";

export interface GradeQuestion {
  id: string;
  sectionId: string;
  topicId: string;
  passageId: string | null;
  difficulty: number;
  correct: number;
  stem: string;
  options: string[];
  explanation: string;
}

export interface GradeSlot {
  id: string;
  /** Номер части теста. */
  p: number;
}

export interface GradeInput {
  slots: GradeSlot[];
  questions: Map<string, GradeQuestion>;
  answers: OrtAnswer[];
  parts: { titleRu: string; titleKy: string }[];
  topics: Map<string, { titleRu: string; titleKy: string; sectionId: string; prerequisites: string[] }>;
  timeSpentSec: number;
}

const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0);

export function gradeAttempt(input: GradeInput): { review: OrtReviewItem[]; report: OrtReport; correct: number; total: number } {
  const byQ = new Map(input.answers.map((a) => [a.q, a]));
  const review: OrtReviewItem[] = [];
  const partAgg = input.parts.map(() => ({ total: 0, correct: 0 }));
  const topicAgg = new Map<string, { total: number; correct: number; wrongWeight: number }>();
  let correct = 0;
  let unanswered = 0;
  for (const s of input.slots) {
    const q = input.questions.get(s.id);
    if (!q) continue; // задание удалено из банка после начала — не засчитываем ни в плюс, ни в минус
    const raw = byQ.get(s.id)?.a;
    const chosen = typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < q.options.length ? raw : null;
    const ok = chosen === q.correct;
    if (chosen === null) unanswered++;
    if (ok) correct++;
    review.push({ q: q.id, sectionId: q.sectionId, topicId: q.topicId, difficulty: q.difficulty, chosen, correct: q.correct, ok, stem: q.stem, options: q.options, explanation: q.explanation, passageId: q.passageId });
    const pa = partAgg[s.p] ?? (partAgg[s.p] = { total: 0, correct: 0 });
    pa.total++;
    if (ok) pa.correct++;
    const ta = topicAgg.get(q.topicId) ?? { total: 0, correct: 0, wrongWeight: 0 };
    ta.total++;
    if (ok) ta.correct++;
    // Ошибка в лёгком задании весит больше: это пробел в базе.
    else ta.wrongWeight += 4 - Math.min(3, Math.max(1, q.difficulty));
    topicAgg.set(q.topicId, ta);
  }
  const total = review.length;

  const sections: OrtGroupResult[] = input.parts.map((p, i) => ({ id: `part-${i}`, titleRu: p.titleRu, titleKy: p.titleKy, total: partAgg[i]?.total ?? 0, correct: partAgg[i]?.correct ?? 0, pct: pct(partAgg[i]?.correct ?? 0, partAgg[i]?.total ?? 0) }));
  const topics = [...topicAgg.entries()].map(([id, a]) => {
    const t = input.topics.get(id);
    return { id, titleRu: t?.titleRu ?? id, titleKy: t?.titleKy ?? id, sectionId: t?.sectionId ?? "", total: a.total, correct: a.correct, pct: pct(a.correct, a.total) };
  });

  // Сильные стороны — тема проверена хотя бы двумя заданиями и решена на 80%+.
  const strengths = topics.filter((t) => t.total >= 2 && t.pct >= 80).sort((a, b) => b.pct - a.pct || b.total - a.total).map((t) => t.id);
  const weaknesses = topics.filter((t) => t.pct < 50).map((t) => t.id);
  // Приоритет: сначала темы с большим «весом ошибок»; если слабая тема опирается на другую слабую — та идёт раньше.
  const weakSet = new Set(weaknesses);
  const ranked = [...weaknesses].sort((a, b) => (topicAgg.get(b)!.wrongWeight - topicAgg.get(a)!.wrongWeight) || (topicAgg.get(b)!.total - topicAgg.get(a)!.total));
  const priority: string[] = [];
  const visit = (id: string, depth = 0) => {
    if (priority.includes(id) || depth > 5) return;
    for (const pre of input.topics.get(id)?.prerequisites ?? []) if (weakSet.has(pre)) visit(pre, depth + 1);
    priority.push(id);
  };
  ranked.forEach((id) => visit(id));
  const top = priority.slice(0, 5);

  const tTitle = (id: string) => topics.find((t) => t.id === id)!;
  const recommendations: { ru: string; ky: string }[] = top.map((id) => {
    const t = tTitle(id);
    return {
      ru: `Тема «${t.titleRu}»: верно ${t.correct} из ${t.total}. Пройдите урок темы, затем тематический тест.`,
      ky: `«${t.titleKy}» темасы: ${t.total} тапшырмадан ${t.correct} туура. Теманын сабагын өтүп, андан кийин тематикалык тестти тапшырыңыз.`,
    };
  });
  if (unanswered > 0) {
    recommendations.push({
      ru: `Без ответа осталось заданий: ${unanswered}. На ОРТ за пропуск баллов нет — тренируйте темп и отмечайте трудные задания, чтобы вернуться к ним.`,
      ky: `Жоопсуз калган тапшырмалар: ${unanswered}. Темпти машыктырып, татаал тапшырмаларды белгилеп, кийин аларга кайтыңыз.`,
    });
  }
  const weakPart = sections.filter((s) => s.total > 0).sort((a, b) => a.pct - b.pct)[0];
  if (weakPart && sections.filter((s) => s.total > 0).length > 1 && weakPart.pct < 60) {
    recommendations.push({
      ru: `Самый слабый раздел — «${weakPart.titleRu}» (${weakPart.pct}%). Уделите ему больше времени в ближайшие дни.`,
      ky: `Эң алсыз бөлүм — «${weakPart.titleKy}» (${weakPart.pct}%). Жакынкы күндөрү ага көбүрөөк убакыт бөлүңүз.`,
    });
  }
  if (!top.length && total > 0) {
    recommendations.push({
      ru: "Слабых тем в этом тесте не выявлено. Переходите к заданиям более высокой сложности и пробным экзаменам.",
      ky: "Бул тестте алсыз темалар табылган жок. Татаалыраак тапшырмаларга жана сыноо экзамендерине өтүңүз.",
    });
  }

  return {
    review,
    correct,
    total,
    report: { pct: pct(correct, total), sections, topics, strengths, weaknesses, priority: top, recommendations, timeSpentSec: Math.max(0, Math.round(input.timeSpentSec)), unanswered },
  };
}

/** Детерминированное перемешивание по seed (для отбора заданий). */
export function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface PickCandidate {
  id: string;
  topicId: string;
  passageId: string | null;
  seen: number;
}

/**
 * Отбор заданий из банка: единицы отбора — отдельные задания и целые тексты (все задания одного текста);
 * сначала реже встречавшиеся ученику, затем по кругу по темам, чтобы покрыть раздел равномерно.
 */
export function pickFromPool(pool: PickCandidate[], count: number, seed: number): string[] {
  const units = new Map<string, PickCandidate[]>();
  for (const c of pool) {
    const key = c.passageId ? `p:${c.passageId}` : `q:${c.id}`;
    const u = units.get(key) ?? [];
    u.push(c);
    units.set(key, u);
  }
  const avgSeen = (u: PickCandidate[]) => u.reduce((s, c) => s + c.seen, 0) / u.length;
  const list = seededShuffle([...units.values()], seed).sort((a, b) => avgSeen(a) - avgSeen(b));
  const out: string[] = [];
  // Сначала целые тексты (в «Чтении» они основа раздела), пока помещаются; затем отдельные задания.
  for (const u of list.filter((x) => x.length > 1)) if (out.length + u.length <= count) out.push(...u.map((c) => c.id));
  // Круговой обход по темам.
  const byTopic = new Map<string, PickCandidate[][]>();
  for (const u of list.filter((x) => x.length === 1)) {
    const t = u[0].topicId;
    byTopic.set(t, [...(byTopic.get(t) ?? []), u]);
  }
  const queues = [...byTopic.values()];
  let progress = true;
  while (out.length < count && progress) {
    progress = false;
    for (const q of queues) {
      if (out.length >= count) break;
      const idx = q.findIndex((u) => out.length + u.length <= count);
      if (idx < 0) continue;
      const [u] = q.splice(idx, 1);
      out.push(...u.map((c) => c.id));
      progress = true;
    }
  }
  return out;
}
