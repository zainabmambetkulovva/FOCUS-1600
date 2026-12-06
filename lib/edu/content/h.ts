/** Компактные конструкторы заданий для авторов программы. */
import type { Difficulty, Exercise, Lang, MathAnswerMode, Skill } from "../types";
import { toneOf } from "../pinyin";

interface Opt {
  skill?: Skill;
  difficulty?: Difficulty;
  hint?: string;
  topic?: string;
}

/** Выбор одного варианта. */
export const mc = (q: string, options: string[], answer: number, explain: string, o: Opt & { passage?: string; say?: { text: string; lang: Lang } } = {}): Exercise => ({
  kind: "choice",
  q,
  options,
  answer,
  explain,
  ...o,
});

/** Вписать слово/фразу (пропуск ___). */
export const fill = (q: string, answers: string | string[], explain: string, o: Opt = {}): Exercise => ({
  kind: "fill",
  q,
  answers: Array.isArray(answers) ? answers : [answers],
  explain,
  ...o,
});

/** Составить предложение: токены разделены « | » или пробелами. */
export const ord = (q: string, sentence: string, explain: string, o: Opt & { alt?: string[] } = {}): Exercise => {
  const split = (s: string) => (s.includes("|") ? s.split("|").map((x) => x.trim()) : s.split(" "));
  const { alt, ...rest } = o;
  return { kind: "order", q, tokens: split(sentence), alt: alt?.map(split), explain, ...rest };
};

/** Сопоставление пар. */
export const match = (q: string, pairs: [string, string][], explain: string, o: Opt = {}): Exercise => ({ kind: "match", q, pairs, explain, ...o });

/** Перевод (несколько допустимых вариантов). */
export const tr = (q: string, answers: string[], explain: string, o: Opt = {}): Exercise => ({ kind: "translate", q, answers, explain, ...o });

/** Математическая задача. */
export const m = (
  q: string,
  answer: string,
  steps: string[],
  o: Opt & { mode?: MathAnswerMode; accept?: string[]; explain?: string } = {},
): Exercise => ({
  kind: "math",
  q,
  answer,
  steps,
  explain: o.explain ?? steps[steps.length - 1] ?? "",
  mode: o.mode,
  accept: o.accept,
  skill: o.skill,
  difficulty: o.difficulty ?? "easy",
  hint: o.hint,
  topic: o.topic,
});

/** Диктант через синтез речи. */
export const dict = (text: string, lang: Lang, explain: string, o: Opt & { answers?: string[] } = {}): Exercise => ({
  kind: "dictation",
  text,
  lang,
  explain,
  skill: o.skill ?? "listening",
  ...o,
});

/** Распознать тон слога (ответ берётся из тонового знака). */
export const tone = (syllable: string, explain: string): Exercise => ({ kind: "tone", syllable, answer: toneOf(syllable), explain, skill: "pronunciation" });

/** Письменное задание с критериями (открытый ответ). */
export const wr = (q: string, criteria: string[], sample?: string, o: Opt & { lang?: Lang } = {}): Exercise => ({
  kind: "write",
  q,
  criteria,
  sample,
  explain: sample ? `Пример ответа: ${sample}` : "Сравните ответ с критериями.",
  skill: o.skill ?? "writing",
  ...o,
});

/** Устное задание (открытый ответ; распознавание речи — только где браузер его поддерживает). */
export const sp = (q: string, lang: Lang, criteria: string[], target?: string): Exercise => ({
  kind: "speak",
  q,
  lang,
  target,
  criteria,
  explain: target ? `Образец: ${target}` : "Сравните ответ с критериями.",
  skill: "speaking",
});

/** Написание иероглифа пальцем. */
export const hz = (char: string, pinyin: string, meaning: string): Exercise => ({
  kind: "hanzi",
  char,
  pinyin,
  meaning,
  explain: `${char} — ${pinyin} — ${meaning}`,
  skill: "characters",
});
