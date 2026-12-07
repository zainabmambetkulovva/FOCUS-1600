/**
 * Банк задач по математике (школа 9 класс + SAT Math) и справочник формул.
 * Все задания составлены для приложения в стиле SAT; это НЕ задания College Board.
 */
import type { Exercise } from "../types";
import { m, mc } from "./h";

export interface BankItem {
  id: string;
  ex: Exercise;
  module: string;
  sat: boolean;
  school: boolean;
}

export interface FormulaDef {
  id: string;
  module: string;
  topic: string;
  title: string;
  latex: string;
  usage: string;
  sat: boolean;
}

type Row = [module: string, sat: boolean, school: boolean, ex: Exercise];

const ROWS: Row[] = [
  // ── Foundation ──
  ["math-m1", true, true, mc("What is 35% of 240?", ["74", "84", "94", "104"], 1, "$240\\cdot 0.35 = 84$.", { skill: "foundation", topic: "Percent" })],
  ["math-m1", true, true, mc("A price increases from \\$40 to \\$50. By what percent did it increase?", ["10%", "20%", "25%", "50%"], 2, "$\\frac{10}{40} = 25\\%$.", { skill: "foundation", topic: "Percent change" })],
  ["math-m1", true, true, m("A recipe uses 3 cups of flour for 4 servings. How many cups for 10 servings?", "7.5", ["$\\frac{3}{4}\\cdot 10 = 7.5$"], { skill: "foundation", topic: "Ratios", accept: ["15/2"] })],
  ["math-m1", false, true, m("$\\frac{5}{6} + \\frac{3}{4}$", "19/12", ["$\\frac{10 + 9}{12}$"], { skill: "foundation", topic: "Fractions" })],
  ["math-m1", true, true, m("$2^5\\cdot 2^{-3}$", "4", ["$2^{2}$"], { skill: "foundation", topic: "Exponents" })],
  ["math-m1", false, true, m("$\\sqrt{48}$ (вида $a\\sqrt b$)", "4√3", ["$\\sqrt{16\\cdot 3}$"], { skill: "foundation", topic: "Radicals", accept: ["4sqrt(3)"] })],
  ["math-m1", true, true, mc("A car travels 150 miles in 2.5 hours. At this rate, how far does it travel in 4 hours?", ["200", "220", "240", "260"], 2, "60 mph × 4 = 240.", { skill: "foundation", topic: "Rates" })],
  // ── Algebra ──
  ["math-m2", true, true, m("If $3x - 7 = 2x + 5$, what is $x$?", "12", ["$x = 12$"], { skill: "algebra", topic: "Linear equations" })],
  ["math-m2", true, true, m("If $\\frac{x}{4} + 3 = 7$, what is $2x$?", "32", ["$x = 16$", "$2x = 32$"], { skill: "algebra", topic: "Linear equations" })],
  ["math-m2", true, true, mc("A gym charges a \\$30 fee plus \\$15 per month. Which expresses the total cost $C$ for $m$ months?", ["$C = 30m + 15$", "$C = 15m + 30$", "$C = 45m$", "$C = 15(m + 30)$"], 1, "Фиксированная часть 30, переменная 15m.", { skill: "algebra", topic: "Linear models" })],
  ["math-m2", true, true, m("Solve the system $x + y = 10$, $x - y = 4$. What is $x$?", "7", ["Сложим: $2x = 14$"], { skill: "algebra", topic: "Systems" })],
  ["math-m2", true, false, mc("For what value of $k$ does the system $2x + 3y = 6$ and $4x + ky = 5$ have no solution?", ["3", "4", "6", "12"], 2, "Параллельные прямые: $\\frac{2}{4} = \\frac{3}{k} \\Rightarrow k = 6$ (свободные члены не пропорциональны).", { skill: "algebra", difficulty: "hard", topic: "Systems" })],
  ["math-m2", true, true, m("Slope of the line $4x - 2y = 8$", "2", ["$y = 2x - 4$"], { skill: "algebra", topic: "Slope" })],
  ["math-m2", true, true, mc("Which inequality represents «at most 12 more than twice $n$»?", ["$y \\le 2n + 12$", "$y \\ge 2n + 12$", "$y < 2n - 12$", "$y = 2n + 12$"], 0, "at most → $\\le$.", { skill: "algebra", topic: "Inequalities" })],
  ["math-m2", true, true, m("The line passes through $(0; 3)$ and $(2; 11)$. What is its slope?", "4", ["$\\frac{11 - 3}{2}$"], { skill: "algebra", topic: "Slope" })],
  // ── Advanced ──
  ["math-m3", true, true, m("$x^2 - 7x + 10 = 0$ (все корни)", "2; 5", ["$(x - 2)(x - 5)$"], { skill: "advanced", topic: "Quadratics", mode: "set" })],
  ["math-m3", true, true, mc("Which is equivalent to $(x + 4)^2$?", ["$x^2 + 16$", "$x^2 + 4x + 16$", "$x^2 + 8x + 16$", "$x^2 + 8x + 8$"], 2, "$(a + b)^2 = a^2 + 2ab + b^2$.", { skill: "advanced", topic: "Polynomials" })],
  ["math-m3", true, true, m("The vertex of $y = (x - 3)^2 - 5$ has what $y$-coordinate?", "-5", ["Вершина $(3; -5)$"], { skill: "advanced", topic: "Quadratic functions" })],
  ["math-m3", true, false, mc("A population of 500 doubles every 3 years. Which models the population after $t$ years?", ["$500\\cdot 2^{t}$", "$500\\cdot 2^{t/3}$", "$500\\cdot 3^{t/2}$", "$500 + 2t$"], 1, "Удвоение за 3 года → показатель $t/3$.", { skill: "advanced", difficulty: "medium", topic: "Exponential models" })],
  ["math-m3", true, false, mc("$f(x) = 1000(0.92)^x$. Which statement is true?", ["f increases 8% each year", "f decreases 8% each year", "f decreases 92% each year", "f increases 92% each year"], 1, "$1 - 0.92 = 0.08$ — убывание на 8%.", { skill: "advanced", topic: "Exponential models" })],
  ["math-m3", true, true, m("If $f(x) = 2x^2 - 3$, what is $f(-2)$?", "5", ["$2\\cdot 4 - 3$"], { skill: "advanced", topic: "Functions" })],
  ["math-m3", true, true, m("Sum of the solutions of $x^2 - 9x + 14 = 0$", "9", ["По Виету $-\\frac{b}{a} = 9$"], { skill: "advanced", topic: "Vieta" })],
  ["math-m3", true, false, mc("How many real solutions does $x^2 + 2x + 5 = 0$ have?", ["0", "1", "2", "infinitely many"], 0, "$D = 4 - 20 < 0$.", { skill: "advanced", topic: "Discriminant" })],
  // ── Geometry & Trigonometry ──
  ["math-m4", true, true, m("A right triangle has legs 6 and 8. Hypotenuse?", "10", ["3-4-5 × 2"], { skill: "geometry", topic: "Pythagorean theorem" })],
  ["math-m4", true, true, m("Area of a circle with diameter 10 (с π)", "25π", ["$r = 5$"], { skill: "geometry", topic: "Circles", accept: ["25pi"] })],
  ["math-m4", true, false, m("Circle $x^2 + y^2 - 4x + 6y = 12$. Radius?", "5", ["$(x - 2)^2 + (y + 3)^2 = 25$"], { skill: "geometry", difficulty: "hard", topic: "Circle equation" })],
  ["math-m4", true, true, mc("In a right triangle, $\\cos A = \\frac{5}{13}$. What is $\\sin A$?", ["$\\frac{5}{12}$", "$\\frac{12}{13}$", "$\\frac{13}{12}$", "$\\frac{8}{13}$"], 1, "Тройка 5-12-13.", { skill: "trigonometry", topic: "Trig ratios" })],
  ["math-m4", true, true, m("Volume of a cube with edge 4", "64", ["$4^3$"], { skill: "geometry", topic: "Volume" })],
  ["math-m4", true, false, m("Convert $\\frac{3\\pi}{2}$ radians to degrees", "270", ["$\\frac32\\cdot 180$"], { skill: "trigonometry", topic: "Radians" })],
  // ── Data ──
  ["math-m5", true, true, m("Mean of 6, 9, 10, 15", "10", ["$40 : 4$"], { skill: "data", topic: "Mean" })],
  ["math-m5", true, true, mc("In a class, 18 of 30 students walk to school. If one student is chosen at random, what is the probability they do NOT walk?", ["$\\frac{2}{5}$", "$\\frac{3}{5}$", "$\\frac{1}{3}$", "$\\frac{12}{18}$"], 0, "$\\frac{12}{30} = \\frac25$.", { skill: "data", topic: "Probability" })],
  ["math-m5", true, false, mc("A survey of 50 randomly selected students at a school finds 30 prefer evening study. Which is the best estimate for 900 students at that school?", ["300", "450", "540", "600"], 2, "$900\\cdot\\frac{30}{50} = 540$.", { skill: "data", topic: "Sampling" })],
  ["math-m5", true, true, m("Median of 5, 1, 8, 3, 9, 6", "5.5", ["1, 3, 5, 6, 8, 9", "$(5 + 6) : 2$"], { skill: "data", topic: "Median", accept: ["11/2"] })],
];

export const MATH_BANK: BankItem[] = ROWS.map(([module, sat, school, ex], i) => ({
  id: `mb-${String(i + 1).padStart(3, "0")}`,
  ex,
  module,
  sat,
  school,
}));

export const MATH_FORMULAS: FormulaDef[] = [
  { id: "f-percent", module: "math-m1", topic: "Percent", title: "Процентное изменение", latex: "\\frac{\\text{новое} - \\text{старое}}{\\text{старое}}\\cdot 100\\%", usage: "Рост/снижение цены, скидки.", sat: true },
  { id: "f-exp", module: "math-m1", topic: "Exponents", title: "Свойства степеней", latex: "a^m a^n = a^{m+n},\\ (a^m)^n = a^{mn},\\ a^{-n} = \\frac{1}{a^n}", usage: "Упрощение выражений.", sat: true },
  { id: "f-slope", module: "math-m2", topic: "Linear", title: "Наклон прямой", latex: "m = \\frac{y_2 - y_1}{x_2 - x_1}", usage: "Скорость изменения.", sat: true },
  { id: "f-line", module: "math-m2", topic: "Linear", title: "Уравнение прямой", latex: "y = mx + b", usage: "$b$ — начальное значение.", sat: true },
  { id: "f-quad", module: "math-m3", topic: "Quadratics", title: "Формула корней", latex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", usage: "Любое квадратное уравнение.", sat: true },
  { id: "f-disc", module: "math-m3", topic: "Quadratics", title: "Дискриминант", latex: "D = b^2 - 4ac", usage: "$D > 0$ — 2 корня, $D = 0$ — 1, $D < 0$ — нет.", sat: true },
  { id: "f-vieta", module: "math-m3", topic: "Quadratics", title: "Теорема Виета", latex: "x_1 + x_2 = -\\frac{b}{a},\\ x_1x_2 = \\frac{c}{a}", usage: "Сумма и произведение корней.", sat: true },
  { id: "f-vertex", module: "math-m3", topic: "Quadratic functions", title: "Вершина параболы", latex: "x_0 = -\\frac{b}{2a}", usage: "Наибольшее/наименьшее значение.", sat: true },
  { id: "f-expgrowth", module: "math-m3", topic: "Exponential", title: "Экспоненциальный рост", latex: "y = a(1 + r)^t", usage: "$r > 0$ — рост, $r < 0$ — убывание.", sat: true },
  { id: "f-sq", module: "math-m3", topic: "Polynomials", title: "Формулы сокращённого умножения", latex: "(a \\pm b)^2 = a^2 \\pm 2ab + b^2,\\ a^2 - b^2 = (a - b)(a + b)", usage: "Разложение на множители.", sat: true },
  { id: "f-pyth", module: "math-m4", topic: "Triangles", title: "Теорема Пифагора", latex: "a^2 + b^2 = c^2", usage: "Прямоугольный треугольник.", sat: true },
  { id: "f-dist", module: "math-m4", topic: "Coordinates", title: "Расстояние между точками", latex: "d = \\sqrt{(x_2 - x_1)^2 + (y_2 - y_1)^2}", usage: "Длина отрезка на плоскости.", sat: true },
  { id: "f-circle", module: "math-m4", topic: "Circles", title: "Окружность", latex: "C = 2\\pi r,\\ S = \\pi r^2,\\ (x - h)^2 + (y - k)^2 = r^2", usage: "Длина, площадь, уравнение.", sat: true },
  { id: "f-arc", module: "math-m4", topic: "Circles", title: "Дуга и сектор", latex: "\\ell = \\frac{\\theta}{360}2\\pi r,\\ S = \\frac{\\theta}{360}\\pi r^2", usage: "Части круга.", sat: true },
  { id: "f-areas", module: "math-m4", topic: "Area", title: "Площади", latex: "S_\\triangle = \\tfrac12 ah,\\ S_{трап} = \\tfrac{a + b}{2}h,\\ S_{ромба} = \\tfrac{d_1d_2}{2}", usage: "Плоские фигуры.", sat: false },
  { id: "f-vol", module: "math-m4", topic: "Volume", title: "Объёмы", latex: "V_{цил} = \\pi r^2h,\\ V_{кон} = \\tfrac13\\pi r^2h,\\ V_{шара} = \\tfrac43\\pi r^3", usage: "Тела вращения.", sat: true },
  { id: "f-trig", module: "math-m4", topic: "Trigonometry", title: "SOH-CAH-TOA", latex: "\\sin = \\frac{O}{H},\\ \\cos = \\frac{A}{H},\\ \\tan = \\frac{O}{A}", usage: "Прямоугольный треугольник.", sat: true },
  { id: "f-special", module: "math-m4", topic: "Trigonometry", title: "Особые треугольники", latex: "45\\text{-}45\\text{-}90:\\ a, a, a\\sqrt2;\\quad 30\\text{-}60\\text{-}90:\\ a, a\\sqrt3, 2a", usage: "Без калькулятора.", sat: true },
  { id: "f-rad", module: "math-m4", topic: "Trigonometry", title: "Радианы", latex: "180° = \\pi\\ \\text{рад}", usage: "Перевод градусов.", sat: true },
  { id: "f-mean", module: "math-m5", topic: "Statistics", title: "Среднее", latex: "\\bar x = \\frac{x_1 + \\ldots + x_n}{n}", usage: "Сумма = среднее × n.", sat: true },
  { id: "f-prob", module: "math-m5", topic: "Probability", title: "Вероятность", latex: "P(A) = \\frac{m}{n},\\ P(\\bar A) = 1 - P(A)", usage: "Равновозможные исходы.", sat: true },
];
