/** Проверка ответов на задания всех типов. Правильные ответы показываются только после отправки. */
import type { Exercise } from "./types";
import { isGraded } from "./types";
import { checkMathAnswer } from "./mathcheck";

/** Нормализация текста: регистр, пунктуация, апострофы, пробелы, распространённые сокращения. */
export function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/\u0307/g, "")
    .replace(/[’‘`´]/g, "'")
    .replace(/[“”«»"]/g, "")
    .replace(/\b(i)'m\b/g, "$1 am")
    .replace(/\b(he|she|it|that|what|there)'s\b/g, "$1 is")
    .replace(/\b(you|we|they)'re\b/g, "$1 are")
    .replace(/\b(i|you|we|they)'ve\b/g, "$1 have")
    .replace(/\b(i|you|he|she|we|they)'ll\b/g, "$1 will")
    .replace(/\b(i|you|he|she|we|they)'d\b/g, "$1 would")
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bcan not\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\bshan't\b/g, "shall not")
    .replace(/\b(\w+)n't\b/g, "$1 not")
    .replace(/[.,!?;:¿¡。，！？、]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Для китайского: убираем пробелы и пунктуацию, сравниваем иероглифы. */
function normZh(s: string): string {
  return s.replace(/[\s.,!?;:。，！？、“”"'«»]/g, "");
}

export type UserAnswer = string | number | string[] | null;

export interface CheckResult {
  /** true/false — автопроверка; null — открытый ответ (проверка вручную или в ChatGPT). */
  correct: boolean | null;
  /** Правильный ответ для показа после проверки. */
  expected: string;
  /** Ответ пользователя строкой (для журнала). */
  given: string;
  /** Ответ не удалось разобрать (математика). */
  unparsed?: boolean;
}

const HAN = /[一-鿿]/;

/** Турецкая строчная: I → ı, İ → i (iPhone делает первую букву заглавной). Применяется к обеим сторонам. */
function normTextTr(s: string): string {
  return normText(s.replace(/I/g, "ı").replace(/İ/g, "i"));
}

/** Пиньинь без тонов: тоновые знаки и цифры тонов не обязательны (на клавиатуре iPhone их трудно набрать). */
function normPinyin(s: string): string {
  return normText(s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[1-5]/g, "").replace(/v/g, "u"))
    .replace(/[\s'-]/g, "");
}

function textMatches(user: string, answers: string[]): boolean {
  if (!user.trim()) return false;
  // Ответ иероглифами сравнивается с вариантами-иероглифами.
  if (HAN.test(user)) {
    const u = normZh(user);
    return !!u && answers.some((a) => HAN.test(a) && normZh(a) === u);
  }
  const latin = answers.filter((a) => !HAN.test(a));
  const u = normText(user);
  if (latin.some((a) => normText(a) === u)) return true;
  if (latin.some((a) => normTextTr(a) === normTextTr(user))) return true;
  // Если среди вариантов есть иероглифы, остальные варианты — пиньинь.
  if (answers.some((a) => HAN.test(a))) {
    const p = normPinyin(user);
    return !!p && latin.some((a) => normPinyin(a) === p);
  }
  return false;
}

/** Проверка слова в словаре (режим «Написать»): учитывает iPhone-ввод, турецкие I/ı и пиньинь без тонов. */
export function wordMatches(typed: string, word: string, pinyin?: string | null): boolean {
  return textMatches(typed, pinyin ? [word, pinyin] : [word]);
}

export function expectedText(ex: Exercise): string {
  switch (ex.kind) {
    case "choice":
      return ex.options[ex.answer];
    case "fill":
    case "translate":
      return ex.answers[0];
    case "order":
      return ex.tokens.join(" ").replace(/ ([.,!?。？！，])/g, "$1");
    case "match":
      return ex.pairs.map(([a, b]) => `${a} — ${b}`).join("; ");
    case "math":
      return ex.answer;
    case "dictation":
      return ex.answers?.[0] ?? ex.text;
    case "tone":
      return toneName(ex.answer);
    case "write":
      return ex.sample ?? "";
    case "speak":
      return ex.target ?? "";
    case "hanzi":
      return `${ex.char} (${ex.pinyin})`;
  }
}

export function toneName(t: number): string {
  return ["", "1-й тон (ровный ˉ)", "2-й тон (восходящий ˊ)", "3-й тон (нисходяще-восходящий ˇ)", "4-й тон (нисходящий ˋ)", "Лёгкий (нейтральный) тон"][t] ?? String(t);
}

export function checkAnswer(ex: Exercise, ans: UserAnswer): CheckResult {
  const expected = expectedText(ex);
  if (!isGraded(ex)) return { correct: null, expected, given: typeof ans === "string" ? ans : JSON.stringify(ans ?? "") };
  switch (ex.kind) {
    case "choice": {
      const i = typeof ans === "number" ? ans : -1;
      return { correct: i === ex.answer, expected, given: i >= 0 ? ex.options[i] ?? "" : "" };
    }
    case "tone": {
      const i = typeof ans === "number" ? ans : -1;
      return { correct: i === ex.answer, expected, given: i > 0 ? toneName(i) : "" };
    }
    case "fill":
    case "translate": {
      const s = typeof ans === "string" ? ans : "";
      return { correct: textMatches(s, ex.answers), expected, given: s };
    }
    case "dictation": {
      const s = typeof ans === "string" ? ans : "";
      return { correct: textMatches(s, ex.answers ?? [ex.text]), expected, given: s };
    }
    case "order": {
      const arr = Array.isArray(ans) ? ans : [];
      const given = arr.join(" ");
      const variants = [ex.tokens, ...(ex.alt ?? [])];
      const ok = variants.some((v) => v.length === arr.length && v.every((t, i) => t === arr[i]));
      return { correct: ok, expected, given };
    }
    case "match": {
      // ans — массив правых частей в порядке левых.
      const arr = Array.isArray(ans) ? ans : [];
      const ok = ex.pairs.every(([, r], i) => arr[i] === r);
      return { correct: ok, expected, given: ex.pairs.map(([l], i) => `${l} — ${arr[i] ?? "?"}`).join("; ") };
    }
    case "math": {
      const s = typeof ans === "string" ? ans : "";
      const r = checkMathAnswer(s, ex.answer, ex.mode ?? "number", ex.accept ?? []);
      return { correct: r.ok, expected, given: s, unparsed: !r.parsed && !!s.trim() };
    }
  }
  return { correct: null, expected, given: "" };
}

/** Текст задания для журнала ошибок и ChatGPT. */
export function promptText(ex: Exercise): string {
  switch (ex.kind) {
    case "choice":
      return `${ex.passage ? ex.passage + "\n\n" : ""}${ex.q}\n${ex.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join("\n")}`;
    case "fill":
    case "translate":
    case "order":
    case "match":
    case "math":
    case "write":
    case "speak":
      return ex.q;
    case "dictation":
      return "Диктант: запишите услышанное";
    case "tone":
      return `Определите тон: ${ex.syllable}`;
    case "hanzi":
      return `Напишите иероглиф ${ex.char} (${ex.pinyin}) — ${ex.meaning}`;
  }
}

/** Детерминированное перемешивание (одинаковое на сервере и клиенте — без ошибок гидратации). */
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rnd = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface ScoreSummary {
  total: number;
  correct: number;
  wrong: number;
  open: number;
  pct: number;
}

export function summarize(results: (boolean | null)[]): ScoreSummary {
  const graded = results.filter((r) => r !== null);
  const correct = graded.filter((r) => r === true).length;
  return {
    total: graded.length,
    correct,
    wrong: graded.length - correct,
    open: results.length - graded.length,
    pct: graded.length ? Math.round((correct / graded.length) * 100) : 0,
  };
}

export const PASS_PCT = 80;
