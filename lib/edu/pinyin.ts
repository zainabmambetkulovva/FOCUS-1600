/** Pinyin: определение тона по диакритике, перевод в цифровую запись, контуры тонов (шкала Чао 1–5). */

const TONE_MARKS: Record<string, [string, number]> = {
  ā: ["a", 1], á: ["a", 2], ǎ: ["a", 3], à: ["a", 4],
  ē: ["e", 1], é: ["e", 2], ě: ["e", 3], è: ["e", 4],
  ī: ["i", 1], í: ["i", 2], ǐ: ["i", 3], ì: ["i", 4],
  ō: ["o", 1], ó: ["o", 2], ǒ: ["o", 3], ò: ["o", 4],
  ū: ["u", 1], ú: ["u", 2], ǔ: ["u", 3], ù: ["u", 4],
  ǖ: ["ü", 1], ǘ: ["ü", 2], ǚ: ["ü", 3], ǜ: ["ü", 4],
};

/** Тон слога: 1–4, 5 — лёгкий (без знака). */
export function toneOf(syllable: string): 1 | 2 | 3 | 4 | 5 {
  for (const ch of syllable.normalize("NFC")) {
    const m = TONE_MARKS[ch];
    if (m) return m[1] as 1 | 2 | 3 | 4;
  }
  return 5;
}

/** «nǐ hǎo» → «ni3 hao3». */
export function toNumbered(pinyin: string): string {
  return pinyin
    .normalize("NFC")
    .split(/(\s+)/)
    .map((part) => {
      if (/^\s+$/.test(part) || !part) return part;
      let tone = 5;
      let base = "";
      for (const ch of part) {
        const m = TONE_MARKS[ch];
        if (m) {
          base += m[0];
          tone = m[1];
        } else base += ch;
      }
      return tone === 5 ? base : base + tone;
    })
    .join("");
}

/** Убрать тоновые знаки (для поиска). */
export function stripTones(pinyin: string): string {
  return [...pinyin.normalize("NFC")].map((c) => TONE_MARKS[c]?.[0] ?? c).join("").replace(/ü/g, "v");
}

/** Контуры тонов по шкале Чао (1 — низко, 5 — высоко): точки начала, середины, конца. */
export const TONE_CONTOURS: Record<number, { name: string; chao: string; points: number[]; mark: string; color: string; tip: string }> = {
  1: { name: "Первый тон", chao: "55", points: [5, 5, 5], mark: "ˉ", color: "#F87171", tip: "Высокий и ровный, как долгое «а-а-а» на одной ноте." },
  2: { name: "Второй тон", chao: "35", points: [3, 4, 5], mark: "ˊ", color: "#FBBF24", tip: "Восходящий, как удивлённый вопрос «А?»." },
  3: { name: "Третий тон", chao: "214", points: [2, 1, 4], mark: "ˇ", color: "#34D399", tip: "Опускается вниз и поднимается. В речи часто звучит только низкая часть (21)." },
  4: { name: "Четвёртый тон", chao: "51", points: [5, 3, 1], mark: "ˋ", color: "#60A5FA", tip: "Резко падает сверху вниз, как команда «Стоп!»." },
  5: { name: "Лёгкий тон", chao: "—", points: [3, 3, 3], mark: "·", color: "#A78BFA", tip: "Короткий и безударный; высота зависит от предыдущего слога." },
};
