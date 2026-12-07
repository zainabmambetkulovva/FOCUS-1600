/**
 * Безопасная проверка математических ответов (без eval / new Function).
 * Собственный рекурсивный парсер: числа, десятичные, дроби a/b, смешанные числа «1 1/2», + − × ÷ * / ^,
 * скобки, неявное умножение (2x, 3(x+1), 2π), √ и sqrt(), π/pi, проценты (25% = 0.25), переменная x (или любая одна буква).
 * Эквивалентность: числа сравниваются с относительной точностью, выражения с x — в нескольких точках.
 */

export type MathAnswerMode = "number" | "expr" | "set" | "pair";

type Node =
  | { t: "num"; v: number }
  | { t: "var" }
  | { t: "neg"; a: Node }
  | { t: "bin"; op: "+" | "-" | "*" | "/" | "^"; a: Node; b: Node }
  | { t: "fn"; name: "sqrt" | "abs"; a: Node };

class ParseError extends Error {}

const MAX_LEN = 200;

const CYR_TO_LAT: Record<string, string> = { "х": "x", "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "у": "y", "к": "k" };

/** Приведение юникод-символов и записи к простому виду. */
export function normalizeMath(input: string): string {
  return input
    .toLowerCase()
    // Русская раскладка: буквы-двойники кириллицы → латиница (х = 5, у = 2х + 1).
    .replace(/[хасеорук]/g, (c) => CYR_TO_LAT[c] ?? c)
    .replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/[−–—]/g, "-")
    .replace(/[×·∙⋅]/g, "*")
    .replace(/÷/g, "/")
    .replace(/,(?=\d{3}(\D|$))/g, "") // 1,000 → 1000 (разделитель тысяч)
    .replace(/(\d),(\d)/g, "$1.$2") // 2,5 → 2.5 (русская запись десятичной дроби)
    .replace(/π|pi/g, "π")
    .replace(/sqrt|√/g, "√")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/\s+/g, " ")
    .trim();
}

interface Tok {
  k: "num" | "var" | "op" | "lp" | "rp" | "sqrt" | "abs" | "pi" | "pct" | "bar";
  v?: string;
}

function tokenize(src: string): Tok[] {
  const s = normalizeMath(src);
  if (s.length > MAX_LEN) throw new ParseError("Слишком длинный ответ");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " ") {
      // Смешанное число «1 1/2» → 1 + 1/2 (только «целое пробел дробь»).
      const m = /^ (\d+)\/(\d+)/.exec(s.slice(i));
      const prev = out[out.length - 1];
      if (m && prev?.k === "num" && /^\d+$/.test(prev.v!) && (out.length === 1 || out[out.length - 2].k === "op" || out[out.length - 2].k === "lp")) {
        out.push({ k: "op", v: "+" });
      }
      i++;
      continue;
    }
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const num = s.slice(i, j);
      if ((num.match(/\./g) ?? []).length > 1) throw new ParseError("Неверное число");
      out.push({ k: "num", v: num });
      i = j;
      continue;
    }
    if (c === "π") out.push({ k: "pi" });
    else if (c === "√") out.push({ k: "sqrt" });
    else if (s.startsWith("abs", i)) {
      out.push({ k: "abs" });
      i += 3;
      continue;
    } else if (c === "|") out.push({ k: "bar" });
    else if (c === "%") out.push({ k: "pct" });
    else if ("+-*/^".includes(c)) out.push({ k: "op", v: c });
    else if (c === "(" || c === "[") out.push({ k: "lp" });
    else if (c === ")" || c === "]") out.push({ k: "rp" });
    else if (/[a-z]/.test(c)) out.push({ k: "var", v: c });
    else throw new ParseError(`Недопустимый символ «${c}»`);
    i++;
  }
  return out;
}

class Parser {
  private p = 0;
  private depth = 0;
  constructor(private toks: Tok[]) {}
  parse(): Node {
    const n = this.expr();
    if (this.p !== this.toks.length) throw new ParseError("Лишние символы");
    return n;
  }
  private peek() {
    return this.toks[this.p];
  }
  private guard() {
    if (++this.depth > 60) throw new ParseError("Слишком сложное выражение");
  }
  private expr(): Node {
    this.guard();
    let a = this.term();
    while (this.peek()?.k === "op" && (this.peek()!.v === "+" || this.peek()!.v === "-")) {
      const op = this.toks[this.p++].v as "+" | "-";
      a = { t: "bin", op, a, b: this.term() };
    }
    this.depth--;
    return a;
  }
  private startsFactor(t: Tok | undefined) {
    return !!t && (t.k === "num" || t.k === "var" || t.k === "lp" || t.k === "sqrt" || t.k === "pi" || t.k === "abs");
  }
  private term(): Node {
    let a = this.unary();
    for (;;) {
      const t = this.peek();
      if (t?.k === "op" && (t.v === "*" || t.v === "/")) {
        this.p++;
        a = { t: "bin", op: t.v as "*" | "/", a, b: this.unary() };
      } else if (this.startsFactor(t)) {
        a = { t: "bin", op: "*", a, b: this.power() }; // неявное умножение
      } else break;
    }
    return a;
  }
  private unary(): Node {
    const t = this.peek();
    if (t?.k === "op" && (t.v === "-" || t.v === "+")) {
      this.p++;
      const a = this.unary();
      return t.v === "-" ? { t: "neg", a } : a;
    }
    return this.power();
  }
  private power(): Node {
    const base = this.postfix();
    if (this.peek()?.k === "op" && this.peek()!.v === "^") {
      this.p++;
      return { t: "bin", op: "^", a: base, b: this.unary() }; // правоассоциативно
    }
    return base;
  }
  private postfix(): Node {
    let a = this.atom();
    while (this.peek()?.k === "pct") {
      this.p++;
      a = { t: "bin", op: "/", a, b: { t: "num", v: 100 } };
    }
    return a;
  }
  private atom(): Node {
    this.guard();
    const t = this.toks[this.p++];
    if (!t) throw new ParseError("Неожиданный конец");
    let n: Node;
    switch (t.k) {
      case "num": {
        const v = Number(t.v);
        if (!Number.isFinite(v)) throw new ParseError("Неверное число");
        n = { t: "num", v };
        break;
      }
      case "var":
        n = { t: "var" };
        break;
      case "pi":
        n = { t: "num", v: Math.PI };
        break;
      case "sqrt":
        n = { t: "fn", name: "sqrt", a: this.peek()?.k === "lp" ? this.atom() : this.power() };
        break;
      case "abs":
        n = { t: "fn", name: "abs", a: this.atom() };
        break;
      case "bar": {
        const inner = this.expr();
        if (this.toks[this.p++]?.k !== "bar") throw new ParseError("Нет закрывающей |");
        n = { t: "fn", name: "abs", a: inner };
        break;
      }
      case "lp": {
        const inner = this.expr();
        if (this.toks[this.p++]?.k !== "rp") throw new ParseError("Нет закрывающей скобки");
        n = inner;
        break;
      }
      default:
        throw new ParseError("Неверная запись");
    }
    this.depth--;
    return n;
  }
}

export function parseMath(src: string): Node {
  return new Parser(tokenize(src)).parse();
}

export function evalNode(n: Node, x: number): number {
  switch (n.t) {
    case "num":
      return n.v;
    case "var":
      return x;
    case "neg":
      return -evalNode(n.a, x);
    case "fn": {
      const v = evalNode(n.a, x);
      return n.name === "sqrt" ? Math.sqrt(v) : Math.abs(v);
    }
    case "bin": {
      const a = evalNode(n.a, x);
      const b = evalNode(n.b, x);
      switch (n.op) {
        case "+":
          return a + b;
        case "-":
          return a - b;
        case "*":
          return a * b;
        case "/":
          return a / b;
        case "^":
          if (Math.abs(b) > 1000) return NaN;
          return Math.pow(a, b);
      }
    }
  }
}

function hasVar(n: Node): boolean {
  switch (n.t) {
    case "var":
      return true;
    case "num":
      return false;
    case "neg":
    case "fn":
      return hasVar(n.a);
    case "bin":
      return hasVar(n.a) || hasVar(n.b);
  }
}

/** Числовое значение ответа или null, если ответ не является корректным числовым выражением. */
export function evalNumber(src: string): number | null {
  try {
    const n = parseMath(stripLhs(src));
    if (hasVar(n)) return null;
    const v = evalNode(n, 0);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

/** «x = 5» → «5»; «y=2x+1» → «2x+1». */
function stripLhs(src: string): string {
  const m = /^\s*[a-z][a-z0-9_]*\s*=\s*(.+)$/i.exec(normalizeMath(src));
  return m ? m[1] : src;
}

export function nearlyEqual(a: number, b: number): boolean {
  const tol = 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= tol;
}

const SAMPLE_X = [-2.7, -1.3, 0.6, 1.9, 3.4, 5.2];

function equivalentExpr(user: string, expected: string): boolean {
  let u: Node, e: Node;
  try {
    u = parseMath(stripLhs(user));
    e = parseMath(stripLhs(expected));
  } catch {
    return false;
  }
  let compared = 0;
  for (const x of SAMPLE_X) {
    const a = evalNode(u, x);
    const b = evalNode(e, x);
    if (!Number.isFinite(b)) continue;
    if (!Number.isFinite(a) || !nearlyEqual(a, b)) return false;
    compared++;
  }
  return compared >= 3;
}

function splitList(src: string): string[] {
  return src
    .replace(/[{}]/g, "")
    .replace(/(?<!\p{L})(and|или|и)(?!\p{L})/giu, ";")
    .split(/[;]|,(?!\d)|\s+or\s+/)
    .map((x) => stripLhs(x.trim()))
    .filter(Boolean);
}

function setOf(src: string): number[] | null {
  const parts = splitList(src);
  const vals = parts.map(evalNumber);
  if (!vals.length || vals.some((v) => v === null)) return null;
  return vals as number[];
}

function pairOf(src: string): [number, number] | null {
  const s = src.trim().replace(/^\(/, "").replace(/\)$/, "");
  const parts = s.split(/[;,]\s*(?=[-\d.√π(])/);
  if (parts.length !== 2) return null;
  const a = evalNumber(parts[0]);
  const b = evalNumber(parts[1]);
  return a === null || b === null ? null : [a, b];
}

/**
 * Проверка ответа. Возвращает true/false; при невозможности разобрать ответ — false с причиной.
 */
/** Единицы измерения и знаки, которые часто дописывают к числу: «12 см», «45°», «$12», «12%». */
const UNIT_RE = /\s*(см²|см2|см³|см3|см|мм|дм|км\/ч|км|м²|м2|м³|м3|м|кг|г|мл|л|ч|мин|сек|руб\.?|сом|долл\.?|cm\^?2|cm\^?3|cm|mm|km\/h|km|m\^?2|m\^?3|m|kg|units?|dollars?|degrees?|градус(?:ов|а)?|°)\s*$/i;

function withoutUnits(s: string, targets: string[]): string | null {
  let t = s.trim().replace(/^\$\s*/, "");
  const before = t;
  t = t.replace(UNIT_RE, "");
  if (/%\s*$/.test(t) && !targets.some((x) => x.includes("%"))) t = t.replace(/\s*%\s*$/, "");
  return t !== s.trim() || t !== before ? t : null;
}

export function checkMathAnswer(user: string, expected: string, mode: MathAnswerMode = "number", accept: string[] = []): { ok: boolean; parsed: boolean } {
  const first = checkMathCore(user, expected, mode, accept);
  if (first.ok || mode !== "number") return first;
  const stripped = withoutUnits(user, [expected, ...accept]);
  if (!stripped) return first;
  const second = checkMathCore(stripped, expected, mode, accept);
  return second.ok || second.parsed ? second : first;
}

function checkMathCore(user: string, expected: string, mode: MathAnswerMode, accept: string[]): { ok: boolean; parsed: boolean } {
  const raw = user.trim();
  if (!raw) return { ok: false, parsed: false };
  const targets = [expected, ...accept];
  // Точное совпадение (например, «A» или текстовый ответ).
  const norm = (s: string) => normalizeMath(s).replace(/\s/g, "");
  if (targets.some((t) => norm(t) === norm(raw))) return { ok: true, parsed: true };

  if (mode === "number") {
    const v = evalNumber(raw);
    if (v === null) return { ok: false, parsed: false };
    return { ok: targets.some((t) => { const e = evalNumber(t); return e !== null && nearlyEqual(v, e); }), parsed: true };
  }
  if (mode === "expr") {
    return { ok: targets.some((t) => equivalentExpr(raw, t)), parsed: (() => { try { parseMath(stripLhs(raw)); return true; } catch { return false; } })() };
  }
  if (mode === "set") {
    const u = setOf(raw);
    if (!u) return { ok: false, parsed: false };
    return {
      ok: targets.some((t) => {
        const e = setOf(t);
        if (!e || e.length !== u.length) return false;
        const used = new Set<number>();
        return e.every((ev) => {
          const idx = u.findIndex((uv, i) => !used.has(i) && nearlyEqual(uv, ev));
          if (idx < 0) return false;
          used.add(idx);
          return true;
        });
      }),
      parsed: true,
    };
  }
  const u = pairOf(raw);
  if (!u) return { ok: false, parsed: false };
  return { ok: targets.some((t) => { const e = pairOf(t); return !!e && nearlyEqual(e[0], u[0]) && nearlyEqual(e[1], u[1]); }), parsed: true };
}
