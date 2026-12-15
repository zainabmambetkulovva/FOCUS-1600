/**
 * Помощники для записи банка заданий.
 * Правило записи: ПРАВИЛЬНЫЙ вариант пишется ПЕРВЫМ. Функция q() переставляет варианты детерминированно
 * (по id задания), одинаково для всех языков, — так у заданий нет «любимой» буквы ответа.
 * Для заданий с фиксированным порядком вариантов (сравнение величин) используйте cmp().
 */
import type { OrtLang, OrtQuestionDef, QuestionText } from "../types";
import { TOPIC_BY_ID } from "./catalog";

export type QT = [stem: string, options: string[], explanation: string];
export const FOCUS_NOTE = "Авторское задание FOCUS 1600";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Перестановка вариантов: правильный (индекс 0) переезжает на позицию pos, остальные сохраняют порядок. */
function place(options: string[], pos: number): string[] {
  const [right, ...rest] = options;
  const out = [...rest];
  out.splice(pos, 0, right);
  return out;
}

function base(id: string, topicId: string, difficulty: 1 | 2 | 3, passageId: string | null) {
  const t = TOPIC_BY_ID.get(topicId);
  if (!t) throw new Error(`Нет темы ${topicId} для задания ${id}`);
  return { id, topicId, sectionId: t.sectionId, subjectId: t.subjectId, passageId, difficulty, source: "focus" as const, sourceNote: FOCUS_NOTE, published: true };
}

/** Задание с выбором ответа; правильный вариант — первый в каждом языке. */
export function q(id: string, topicId: string, difficulty: 1 | 2 | 3, text: Partial<Record<OrtLang, QT>>, passageId: string | null = null): OrtQuestionDef {
  const langs = Object.keys(text) as OrtLang[];
  const n = text[langs[0]]![1].length;
  for (const l of langs) if (text[l]![1].length !== n) throw new Error(`${id}: разное число вариантов в языках`);
  const pos = hash(id) % n;
  const out: Partial<Record<OrtLang, QuestionText>> = {};
  for (const l of langs) {
    const [stem, options, explanation] = text[l]!;
    out[l] = { stem, options: place(options, pos), explanation };
  }
  return { ...base(id, topicId, difficulty, passageId), text: out, correct: pos };
}

/** Сравнение величин: варианты всегда в одном порядке (А больше, Б больше, равны, недостаточно данных). */
const CMP: Record<"ru" | "ky", string[]> = {
  ru: ["Величина в колонке А больше", "Величина в колонке Б больше", "Величины равны", "Информации недостаточно, чтобы сравнить"],
  ky: ["А мамычасындагы чоңдук чоң", "Б мамычасындагы чоңдук чоң", "Чоңдуктар барабар", "Салыштырууга маалымат жетишсиз"],
};
export type CmpAnswer = "A" | "B" | "eq" | "unk";
const CMP_INDEX: Record<CmpAnswer, number> = { A: 0, B: 1, eq: 2, unk: 3 };

export function cmp(
  id: string,
  difficulty: 1 | 2 | 3,
  answer: CmpAnswer,
  text: { ru: [cond: string, a: string, b: string, explanation: string]; ky: [cond: string, a: string, b: string, explanation: string] },
): OrtQuestionDef {
  const make = (l: "ru" | "ky"): QuestionText => {
    const [cond, a, b, explanation] = text[l];
    const head = l === "ru" ? "Сравните величины в колонках А и Б." : "А жана Б мамычаларындагы чоңдуктарды салыштырыңыз.";
    const stem = `${head}${cond ? `\n\n${cond}` : ""}\n\n**А:** ${a}\n\n**Б:** ${b}`;
    return { stem, options: CMP[l], explanation };
  };
  return { ...base(id, "m-compare", difficulty, null), text: { ru: make("ru"), ky: make("ky") }, correct: CMP_INDEX[answer] };
}
