/** Математика: школьная программа 9 класса (Кыргызстан) + SAT Math 800. */
import type { Exercise, SubjectDef } from "../types";
import { m, mc } from "./h";
import { MATH_ALGEBRA, MATH_FOUNDATION } from "./math-1";
import { MATH_ADVANCED } from "./math-2";
import { MATH_DATA, MATH_GEOMETRY, MATH_SAT } from "./math-3";
import { MATH_BANK } from "./math-bank";

const ids = (ls: { id: string; kind?: string }[]) => ls.filter((l) => l.kind !== "assessment").map((l) => l.id);
const NOT_OFFICIAL = "Внутренняя проверка приложения. Это не официальный балл SAT и не результат College Board.";

/** Диагностика: задание → урок, который можно засчитать при верном ответе. */
const DIAG: [string, Exercise][] = [
  ["math-01", m("$\\frac{2}{3} + \\frac{1}{4}$", "11/12", ["$\\frac{8 + 3}{12}$"], { skill: "foundation" })],
  ["math-02", m("Найдите 15% от 80", "12", ["$80\\cdot 0{,}15$"], { skill: "foundation" })],
  ["math-03", m("$\\frac{x}{6} = \\frac{5}{3}$", "10", ["$3x = 30$"], { skill: "foundation" })],
  ["math-04", m("$-3 + 4\\cdot(-2)$", "-11", ["$-3 - 8$"], { skill: "foundation" })],
  ["math-05", m("$3^2\\cdot 3^{-1}$", "3", ["$3^{1}$"], { skill: "foundation" })],
  ["math-06", m("$\\sqrt{50}$ (вида $a\\sqrt b$)", "5√2", ["$\\sqrt{25\\cdot 2}$"], { skill: "foundation", accept: ["5sqrt(2)"] })],
  ["math-07", m("$|x| = 4$ (все корни)", "4; -4", ["$x = \\pm 4$"], { skill: "foundation", mode: "set" })],
  ["math-08", m("$7x - 3 = 4x + 9$", "4", ["$3x = 12$"], { skill: "algebra" })],
  ["math-10", m("$y = 2x$, $x + y = 9$. Ответ $(x; y)$", "(3; 6)", ["$3x = 9$"], { skill: "algebra", mode: "pair" })],
  ["math-13", mc("Решение $-3x > 12$:", ["$x > -4$", "$x < -4$", "$x > 4$", "$x < 4$"], 1, "При делении на отрицательное знак меняется.", { skill: "algebra" })],
  ["math-15", m("$x^2 - 5x + 6 = 0$ (все корни)", "2; 3", ["$(x - 2)(x - 3)$"], { skill: "advanced", mode: "set" })],
  ["math-16", mc("Сколько корней у $x^2 + x + 3 = 0$?", ["0", "1", "2"], 0, "$D = 1 - 12 < 0$.", { skill: "advanced" })],
  ["math-18", m("Наклон прямой через $(1; 2)$ и $(3; 8)$", "3", ["$\\frac{6}{2}$"], { skill: "algebra" })],
  ["math-19", m("Абсцисса вершины $y = x^2 - 8x + 1$", "4", ["$x_0 = \\frac{8}{2}$"], { skill: "advanced" })],
  ["math-22", m("Разложите $x^2 - 49$", "(x-7)(x+7)", ["Разность квадратов"], { skill: "advanced", mode: "expr" })],
  ["math-25", m("Катеты 8 и 15. Гипотенуза?", "17", ["$\\sqrt{64 + 225}$"], { skill: "geometry" })],
  ["math-27", m("Площадь круга радиуса 3 (с π)", "9π", ["$\\pi\\cdot 9$"], { skill: "geometry", accept: ["9pi"] })],
  ["math-29", m("Треугольник 3-4-5: $\\sin$ угла против стороны 3", "3/5", ["$\\frac{3}{5}$"], { skill: "trigonometry", accept: ["0.6"] })],
  ["math-31", m("Медиана 2, 9, 4, 7, 1", "4", ["1, 2, 4, 7, 9"], { skill: "data" })],
  ["math-32", m("Кубик. $P$(выпадет 6)?", "1/6", ["1 из 6"], { skill: "data" })],
];

const ALL = [...MATH_FOUNDATION, ...MATH_ALGEBRA, ...MATH_ADVANCED, ...MATH_GEOMETRY, ...MATH_DATA, ...MATH_SAT];

export const MATH: SubjectDef = {
  id: "math",
  title: "Mathematics",
  titleRu: "Математика",
  icon: "📐",
  color: "#6366F1",
  gradient: ["#818CF8", "#4338CA"],
  startLevel: "9 класс",
  targetLevel: "SAT Math 800",
  extraGoal: "Объяснения на русском и кыргызском; задания SAT — на английском",
  skills: ["foundation", "algebra", "advanced", "geometry", "trigonometry", "data", "sat_math"],
  levels: [
    {
      code: "Y1",
      title: "12 недель · 9 класс + SAT",
      description: "Шесть модулей: от дробей до нелинейных систем, с параллельной подготовкой к SAT Math.",
      modules: [
        { id: "math-m1", title: "Mathematical Foundation", description: "Дроби, проценты, пропорции, порядок действий, степени, корни, модуль.", lessons: MATH_FOUNDATION },
        { id: "math-m2", title: "Algebra", description: "Линейные уравнения, текстовые задачи, системы, неравенства.", lessons: MATH_ALGEBRA },
        { id: "math-m3", title: "Advanced Math", description: "Квадратные уравнения, функции, показательный рост, многочлены.", lessons: MATH_ADVANCED },
        { id: "math-m4", title: "Geometry & Trigonometry", description: "Углы, Пифагор, площади, окружность, объёмы, sin/cos/tan, радианы.", lessons: MATH_GEOMETRY },
        { id: "math-m5", title: "Problem Solving & Data Analysis", description: "Статистика, вероятность, интерпретация данных и выборок.", lessons: MATH_DATA },
        { id: "math-m6", title: "SAT Math Mastery", description: "Стратегии, Desmos, нелинейные системы, комплексный экзамен.", lessons: MATH_SAT },
      ],
      goals: ["Уверенная программа 9 класса", "Все 4 домена SAT Math", "Работа с Desmos"],
    },
    {
      code: "Y2",
      title: "SAT 700 → 800",
      description: "Следующий этап — откроется после комплексного экзамена.",
      modules: [
        {
          id: "math-y2-m1",
          title: "Сложные задачи SAT",
          description: "Контент в разработке.",
          lessons: [],
          planned: ["Задачи с параметром", "Сложные модели роста", "Окружности и тригонометрия единичной окружности", "Комплексные числа (для школьной программы)", "Тренировка второго «сложного» модуля SAT"],
        },
      ],
      goals: ["Стабильно 750+ на практических тестах", "Ноль ошибок по невнимательности"],
    },
  ],
  assessments: [
    {
      id: "math-diagnostic",
      subject: "math",
      kind: "diagnostic",
      title: "Диагностика по математике",
      description: "20 заданий по всем модулям. Уроки, где задание решено верно, можно пройти по ускоренной схеме (только мини-тест).",
      week: 1,
      passPct: 0,
      timeLimitSec: 30 * 60,
      items: DIAG.map(([, e]) => e),
      diagnosticMap: Object.fromEntries(DIAG.map(([l], i) => [i, l])),
      disclaimer: "Диагностика определяет стартовые темы, а не балл. Пока результатов нет, уровень показывается как «Не проверено».",
    },
    {
      id: "math-monthly-1",
      subject: "math",
      kind: "monthly",
      title: "Контрольная за месяц 1",
      description: "20 заданий из мини-тестов уроков 1–11.",
      week: 4,
      passPct: 80,
      timeLimitSec: 35 * 60,
      fromLessons: ids([...MATH_FOUNDATION, ...MATH_ALGEBRA.slice(0, 4)]),
      sample: 20,
      disclaimer: NOT_OFFICIAL,
    },
    {
      id: "math-sat-practice",
      subject: "math",
      kind: "sat_practice",
      title: "SAT Math: тренировочный набор",
      description: `${MATH_BANK.filter((b) => b.sat).length} оригинальных заданий в стиле SAT по всем доменам. Desmos разрешён.`,
      passPct: 80,
      timeLimitSec: 45 * 60,
      items: MATH_BANK.filter((b) => b.sat).map((b) => b.ex),
      disclaimer: `${NOT_OFFICIAL} Для настоящего балла пройдите официальный практический тест в Bluebook.`,
    },
    {
      id: "math-final",
      subject: "math",
      kind: "final",
      title: "Итоговый экзамен по всем модулям",
      description: "30 заданий из мини-тестов всех уроков.",
      week: 12,
      passPct: 80,
      timeLimitSec: 45 * 60,
      fromLessons: ids(ALL),
      sample: 30,
      disclaimer: NOT_OFFICIAL,
    },
  ],
  resources: [
    { title: "Desmos Graphing Calculator", url: "https://www.desmos.com/calculator", note: "Тот же калькулятор встроен в SAT (Bluebook)." },
    { title: "Khan Academy — SAT Math", url: "https://www.khanacademy.org/test-prep/digital-sat", note: "Бесплатная официальная подготовка вместе с College Board." },
    { title: "College Board — Bluebook practice tests", url: "https://satsuite.collegeboard.org/digital/digital-practice-preparation/practice-tests", note: "Официальные практические тесты — единственный источник реального балла." },
  ],
};
