"use client";
import { useState } from "react";
import { Edges } from "@react-three/drei";
import { Chips, Readout, Slider, useL, useQ } from "../kit";
import { LabLayout, Stage } from "../Stage";

type Shape = "cube" | "cuboid" | "pyramid" | "cylinder" | "cone" | "sphere";
const f = (x: number) => (Math.round(x * 100) / 100).toString().replace(".", ",");

export default function SolidsScene() {
  const { t } = useL();
  const [shape, setShape] = useState<Shape>("pyramid");
  const [a, setA] = useState(4);
  const [b, setB] = useState(3);
  const [h, setH] = useState(5);
  const [r, setR] = useState(2);
  const [ghost, setGhost] = useState(true);

  // Объём, площадь боковой и полной поверхности + формулы с подставленными числами.
  let V = 0, Sside = 0, Stotal = 0, formulaV = "", formulaS = "";
  const PI = Math.PI;
  switch (shape) {
    case "cube": V = a ** 3; Stotal = 6 * a * a; Sside = 4 * a * a; formulaV = `V = a³ = ${f(a)}³`; formulaS = `S = 6a² = 6·${f(a)}²`; break;
    case "cuboid": V = a * b * h; Stotal = 2 * (a * b + a * h + b * h); Sside = 2 * h * (a + b); formulaV = `V = a·b·h = ${f(a)}·${f(b)}·${f(h)}`; formulaS = `S = 2(ab + ah + bh)`; break;
    case "pyramid": {
      V = (a * a * h) / 3;
      const slant = Math.sqrt(h * h + (a / 2) ** 2);
      Sside = 2 * a * slant; Stotal = a * a + Sside;
      formulaV = `V = ⅓·a²·h = ⅓·${f(a)}²·${f(h)}`; formulaS = `S = a² + 2·a·l,  l = √(h² + (a/2)²) = ${f(slant)}`; break;
    }
    case "cylinder": V = PI * r * r * h; Sside = 2 * PI * r * h; Stotal = Sside + 2 * PI * r * r; formulaV = `V = π·r²·h = π·${f(r)}²·${f(h)}`; formulaS = `S = 2πr(r + h)`; break;
    case "cone": {
      V = (PI * r * r * h) / 3;
      const l = Math.hypot(r, h);
      Sside = PI * r * l; Stotal = Sside + PI * r * r;
      formulaV = `V = ⅓·π·r²·h = ⅓·π·${f(r)}²·${f(h)}`; formulaS = `S = πr(r + l),  l = √(r² + h²) = ${f(l)}`; break;
    }
    case "sphere": V = (4 / 3) * PI * r ** 3; Stotal = 4 * PI * r * r; Sside = Stotal; formulaV = `V = ⁴⁄₃·π·r³ = ⁴⁄₃·π·${f(r)}³`; formulaS = `S = 4πr² = 4π·${f(r)}²`; break;
  }
  const uses = { a: ["cube", "cuboid", "pyramid"].includes(shape), b: shape === "cuboid", h: ["cuboid", "pyramid", "cylinder", "cone"].includes(shape), r: ["cylinder", "cone", "sphere"].includes(shape) };
  const names: Record<Shape, string> = { cube: t("Куб", "Куб"), cuboid: t("Параллелепипед", "Параллелепипед"), pyramid: t("Пирамида", "Пирамида"), cylinder: t("Цилиндр", "Цилиндр"), cone: t("Конус", "Конус"), sphere: t("Шар", "Шар") };

  return (
    <LabLayout
      title={t("Объёмные тела: объём и площадь", "Көлөмдүү денелер: көлөм жана аянт")}
      desc={t("Меняйте размеры — тело перестраивается, а объём и площадь пересчитываются по формулам.", "Өлчөмдөрүн өзгөртүңүз — дене кайра курулат, көлөм жана аянт формулалар боюнча кайра эсептелет.")}
      stage={<Stage camera={[4.6, 3.6, 5.4]} minDistance={3} maxDistance={20}><Solid shape={shape} a={a} b={b} h={h} r={r} ghost={ghost && shape === "pyramid" || ghost && shape === "cone"} /></Stage>}
    >
      <Chips value={shape} onChange={setShape} options={(Object.keys(names) as Shape[]).map((k) => ({ value: k, label: names[k] }))} />
      <div className="grid gap-1">
        {uses.a && <Slider label={shape === "pyramid" ? t("Сторона основания a", "Негизинин жагы a") : t("Ребро a", "Кыры a")} value={a} min={1} max={8} step={0.5} unit={t("см", "см")} onChange={setA} />}
        {uses.b && <Slider label={t("Ребро b", "Кыры b")} value={b} min={1} max={8} step={0.5} unit={t("см", "см")} onChange={setB} />}
        {uses.h && <Slider label={t("Высота h", "Бийиктиги h")} value={h} min={1} max={10} step={0.5} unit={t("см", "см")} onChange={setH} />}
        {uses.r && <Slider label={t("Радиус r", "Радиусу r")} value={r} min={0.5} max={5} step={0.5} unit={t("см", "см")} onChange={setR} />}
      </div>
      {(shape === "pyramid" || shape === "cone") && (
        <label className="flex items-center gap-2 text-[13px] text-muted">
          <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} />
          {shape === "pyramid" ? t("Показать призму с тем же основанием и высотой", "Ошол эле негиздүү жана бийиктиктеги призманы көрсөтүү") : t("Показать цилиндр с тем же основанием и высотой", "Ошол эле негиздүү жана бийиктиктеги цилиндрди көрсөтүү")}
        </label>
      )}
      <Readout items={[{ k: t("Объём", "Көлөмү"), v: `${f(V)} ${t("см³", "см³")}` }, { k: t("Полная поверхность", "Толук бети"), v: `${f(Stotal)} ${t("см²", "см²")}` }, ...(shape !== "sphere" ? [{ k: t("Боковая поверхность", "Каптал бети"), v: `${f(Sside)} ${t("см²", "см²")}` }] : [])]} />
      <div className="rounded-2xl bg-card-2 p-3 grid gap-1.5">
        <div className="font-mono text-[12.5px] break-words">{formulaV} = {f(V)}</div>
        <div className="font-mono text-[12.5px] break-words">{formulaS}</div>
        {(shape === "pyramid" || shape === "cone") && (
          <div className="text-[13px] text-muted">{t(`Объём ${shape === "pyramid" ? "пирамиды" : "конуса"} ровно в 3 раза меньше объёма ${shape === "pyramid" ? "призмы" : "цилиндра"} с тем же основанием и высотой: ${f(V * 3)} ÷ 3 = ${f(V)}.`, `${shape === "pyramid" ? "Пирамиданын" : "Конустун"} көлөмү ошол эле негиздүү жана бийиктиктеги ${shape === "pyramid" ? "призмадан" : "цилиндрден"} так 3 эсе аз: ${f(V * 3)} ÷ 3 = ${f(V)}.`)}</div>
        )}
      </div>
    </LabLayout>
  );
}

function Solid({ shape, a, b, h, r, ghost }: { shape: Shape; a: number; b: number; h: number; r: number; ghost: boolean }) {
  const { seg } = useQ();
  const k = 0.5; // 1 см = 0,5 условной единицы
  const mat = <meshStandardMaterial color="#5B52FF" transparent opacity={0.88} roughness={0.45} />;
  const ghostMat = <meshStandardMaterial color="#22D3EE" transparent opacity={0.12} depthWrite={false} />;
  const radial = Math.max(12, Math.round(48 * seg));
  const edge = <Edges color="#E9E3FF" threshold={20} />;
  switch (shape) {
    case "cube":
      return <mesh position={[0, (a * k) / 2, 0]}><boxGeometry args={[a * k, a * k, a * k]} />{mat}{edge}</mesh>;
    case "cuboid":
      return <mesh position={[0, (h * k) / 2, 0]}><boxGeometry args={[a * k, h * k, b * k]} />{mat}{edge}</mesh>;
    case "pyramid":
      return (
        <group>
          <mesh position={[0, (h * k) / 2, 0]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[(a * k) / Math.SQRT2, h * k, 4]} />{mat}{edge}</mesh>
          {ghost && <mesh position={[0, (h * k) / 2, 0]}><boxGeometry args={[a * k, h * k, a * k]} />{ghostMat}<Edges color="#22D3EE" threshold={20} /></mesh>}
        </group>
      );
    case "cylinder":
      return <mesh position={[0, (h * k) / 2, 0]}><cylinderGeometry args={[r * k, r * k, h * k, radial]} />{mat}</mesh>;
    case "cone":
      return (
        <group>
          <mesh position={[0, (h * k) / 2, 0]}><coneGeometry args={[r * k, h * k, radial]} />{mat}</mesh>
          {ghost && <mesh position={[0, (h * k) / 2, 0]}><cylinderGeometry args={[r * k, r * k, h * k, radial]} />{ghostMat}</mesh>}
        </group>
      );
    default:
      return <mesh position={[0, r * k, 0]}><sphereGeometry args={[r * k, radial, Math.round(radial / 2)]} />{mat}</mesh>;
  }
}
