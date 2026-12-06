"use client";
import { useMemo, useState } from "react";
import { ExternalLink, Shuffle } from "lucide-react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Button, Card, SectionTitle, Segmented, cn } from "@/components/ui";
import { Rich } from "@/components/edu/Rich";
import { ExerciseView } from "@/components/edu/ExerciseView";
import { MATH_BANK, MATH_FORMULAS } from "@/lib/edu/content/math-bank";
import { getSubject } from "@/lib/edu/catalog";
import { checkAnswer, type CheckResult, type UserAnswer } from "@/lib/edu/grade";
import { logPractice } from "@/lib/client/edu";

type Tab = "formulas" | "graph" | "bank";

export default function MathToolsPage() {
  const [tab, setTab] = useState<Tab>("formulas");
  return (
    <div className="pb-10">
      <BackHeader title="Математика" sub="Инструменты" />
      <div className="px-4 mt-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "formulas", label: "Формулы" },
            { value: "graph", label: "Графики" },
            { value: "bank", label: "Банк задач" },
          ]}
        />
        {tab === "formulas" && <Formulas />}
        {tab === "graph" && <Graph />}
        {tab === "bank" && <Bank />}
        <a href="https://www.desmos.com/calculator" target="_blank" rel="noopener noreferrer" className="block mt-6">
          <Card className="p-4 flex items-center gap-3">
            <div className="flex-1">
              <div className="font-semibold">Открыть Desmos</div>
              <div className="text-[12px] text-muted">Бесплатный графический калькулятор — тот же, что встроен в SAT (Bluebook). Нужен интернет.</div>
            </div>
            <ExternalLink size={16} className="text-muted" />
          </Card>
        </a>
      </div>
    </div>
  );
}

function Formulas() {
  const modules = getSubject("math")!.levels[0].modules;
  const [sat, setSat] = useState(false);
  return (
    <>
      <label className="flex items-center gap-2 mt-3 text-[13px]">
        <input type="checkbox" checked={sat} onChange={(e) => setSat(e.target.checked)} /> Только формулы для SAT
      </label>
      {modules.map((m) => {
        const list = MATH_FORMULAS.filter((f) => f.module === m.id && (!sat || f.sat));
        if (!list.length) return null;
        return (
          <div key={m.id}>
            <SectionTitle>{m.title}</SectionTitle>
            <div className="grid gap-2">
              {list.map((f) => (
                <Card key={f.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <div className="text-[13px] font-semibold text-accent flex-1">{f.title}</div>
                    {f.sat && <span className="text-[10px] font-bold text-[#8B5CF6]">SAT</span>}
                  </div>
                  <Rich as="div" text={`$${f.latex}$`} className="text-[16px] mt-1 overflow-x-auto" />
                  <Rich as="div" text={f.usage} className="text-[12px] text-muted mt-1" />
                </Card>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

type Fn = "linear" | "quad" | "exp";

function Graph() {
  const [fn, setFn] = useState<Fn>("linear");
  const [p, setP] = useState({ k: 1, b: 0, a: 1, h: 0, q: 0, ea: 1, eb: 2 });
  const W = 320;
  const R = 10; // окно −10…10
  const sx = (x: number) => ((x + R) / (2 * R)) * W;
  const sy = (y: number) => W - ((y + R) / (2 * R)) * W;
  const f = useMemo(() => {
    if (fn === "linear") return (x: number) => p.k * x + p.b;
    if (fn === "quad") return (x: number) => p.a * (x - p.h) ** 2 + p.q;
    return (x: number) => p.ea * p.eb ** x;
  }, [fn, p]);
  const path = useMemo(() => {
    let d = "";
    let pen = false;
    for (let i = 0; i <= 400; i++) {
      const x = -R + (i / 400) * 2 * R;
      const y = f(x);
      if (!Number.isFinite(y) || Math.abs(y) > 60) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
      pen = true;
    }
    return d;
  }, [f]);
  const fmt = (n: number) => (Math.round(n * 100) / 100).toString().replace("-", "−");
  const formula =
    fn === "linear"
      ? `y = ${fmt(p.k)}x ${p.b >= 0 ? "+" : "−"} ${fmt(Math.abs(p.b))}`
      : fn === "quad"
        ? `y = ${fmt(p.a)}(x ${p.h >= 0 ? "−" : "+"} ${fmt(Math.abs(p.h))})^2 ${p.q >= 0 ? "+" : "−"} ${fmt(Math.abs(p.q))}`
        : `y = ${fmt(p.ea)}\\cdot ${fmt(p.eb)}^x`;
  const facts =
    fn === "linear"
      ? [`Наклон $k = ${fmt(p.k)}$`, `Пересечение с осью $y$: $(0; ${fmt(p.b)})$`, p.k !== 0 ? `Нуль функции: $x = ${fmt(-p.b / p.k)}$` : "Горизонтальная прямая"]
      : fn === "quad"
        ? [`Вершина $(${fmt(p.h)}; ${fmt(p.q)})$`, `Ветви ${p.a > 0 ? "вверх" : p.a < 0 ? "вниз" : "— не парабола ($a = 0$)"}`, `Ось симметрии $x = ${fmt(p.h)}$`]
        : [`Начальное значение $f(0) = ${fmt(p.ea)}$`, p.eb > 1 ? `Рост: ×${fmt(p.eb)} на каждую единицу $x$` : p.eb < 1 ? `Убывание: ×${fmt(p.eb)} на каждую единицу $x$` : "Постоянная функция"];
  const slider = (key: keyof typeof p, label: string, min: number, max: number, step: number) => (
    <label className="block">
      <div className="flex justify-between text-[13px]">
        <span>{label}</span>
        <span className="tabular text-muted">{fmt(p[key])}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={p[key]} onChange={(e) => setP({ ...p, [key]: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
    </label>
  );
  return (
    <div className="mt-3">
      <div className="flex gap-1.5">
        {(
          [
            ["linear", "Линейная"],
            ["quad", "Квадратичная"],
            ["exp", "Показательная"],
          ] as [Fn, string][]
        ).map(([v, l]) => (
          <button key={v} onClick={() => setFn(v)} className={cn("h-8 px-3 rounded-full text-[13px] font-semibold hairline", fn === v ? "bg-accent-soft text-accent" : "bg-card text-muted")}>
            {l}
          </button>
        ))}
      </div>
      <Card className="p-3 mt-3">
        <Rich as="div" text={`$${formula}$`} className="text-center text-[17px]" />
        <svg viewBox={`0 0 ${W} ${W}`} className="w-full mt-2 rounded-xl bg-card-2" role="img" aria-label={`График ${formula}`}>
          {Array.from({ length: 2 * R + 1 }, (_, i) => i - R).map((v) => (
            <g key={v}>
              <line x1={sx(v)} x2={sx(v)} y1={0} y2={W} stroke="var(--line)" />
              <line y1={sy(v)} y2={sy(v)} x1={0} x2={W} stroke="var(--line)" />
            </g>
          ))}
          <line x1={sx(0)} x2={sx(0)} y1={0} y2={W} stroke="var(--muted)" strokeWidth={1.2} />
          <line y1={sy(0)} y2={sy(0)} x1={0} x2={W} stroke="var(--muted)" strokeWidth={1.2} />
          {[-10, -5, 5, 10].map((v) => (
            <g key={v} fontSize={9} fill="var(--muted)">
              <text x={sx(v) + 2} y={sy(0) - 3}>
                {v}
              </text>
              <text x={sx(0) + 3} y={sy(v) + 3}>
                {v}
              </text>
            </g>
          ))}
          <path d={path} fill="none" stroke="#8B5CF6" strokeWidth={2.6} strokeLinecap="round" />
          {fn === "quad" && Math.abs(p.h) <= R && Math.abs(p.q) <= R && <circle cx={sx(p.h)} cy={sy(p.q)} r={4} fill="#F59E0B" />}
        </svg>
        <div className="grid gap-2 mt-3">
          {fn === "linear" && (
            <>
              {slider("k", "k (наклон)", -5, 5, 0.25)}
              {slider("b", "b (сдвиг)", -10, 10, 0.5)}
            </>
          )}
          {fn === "quad" && (
            <>
              {slider("a", "a", -3, 3, 0.25)}
              {slider("h", "h (вершина по x)", -8, 8, 0.5)}
              {slider("q", "k (вершина по y)", -8, 8, 0.5)}
            </>
          )}
          {fn === "exp" && (
            <>
              {slider("ea", "a (начальное значение)", 0.25, 5, 0.25)}
              {slider("eb", "b (основание)", 0.25, 3, 0.05)}
            </>
          )}
        </div>
        <ul className="mt-3 grid gap-1">
          {facts.map((t) => (
            <li key={t} className="text-[13px]">
              • <Rich text={t} />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Bank() {
  const [scope, setScope] = useState<"all" | "sat" | "school">("all");
  const pool = useMemo(() => MATH_BANK.filter((b) => scope === "all" || (scope === "sat" ? b.sat : b.school)), [scope]);
  const [i, setI] = useState(0);
  const [value, setValue] = useState<UserAnswer>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const item = pool[i % Math.max(1, pool.length)];
  const go = (n: number) => {
    setI(n);
    setValue(null);
    setResult(null);
  };
  if (!item) return null;
  return (
    <div className="mt-3">
      <Segmented
        value={scope}
        onChange={(v) => {
          setScope(v);
          go(0);
        }}
        options={[
          { value: "all", label: "Все" },
          { value: "sat", label: "SAT" },
          { value: "school", label: "Школа" },
        ]}
      />
      <Card className="p-4 mt-3">
        <div className="text-[11px] text-muted mb-1">
          Задача {(i % pool.length) + 1} из {pool.length} · {getSubject("math")!.levels[0].modules.find((m) => m.id === item.module)?.title}
        </div>
        <ExerciseView ex={item.ex} id={item.id} value={value} onChange={setValue} result={result} />
        <div className="flex gap-2 mt-3">
          {!result ? (
            <Button
              variant="primary"
              onClick={() => {
                const r = checkAnswer(item.ex, value);
                setResult(r);
                if (r.correct !== null) void logPractice(item.id, item.ex, null, "math", value, r.correct);
              }}
            >
              Проверить
            </Button>
          ) : (
            <Button variant="primary" onClick={() => go(i + 1)}>
              Следующая
            </Button>
          )}
          <Button ariaLabel="Случайная задача" onClick={() => go(Math.floor(Math.random() * pool.length))}>
            <Shuffle size={16} />
          </Button>
        </div>
      </Card>
      <p className="text-[11px] text-faint mt-2 px-1">Задачи составлены для приложения в стиле SAT и школьной программы; это не официальные задания College Board.</p>
    </div>
  );
}
