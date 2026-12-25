"use client";
import { useMemo, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { Field } from "@/components/ui";
import { Notice } from "@/components/ort/common";
import { LabLayout, Stage } from "../Stage";
import { Chips, Readout, useL } from "../kit";

type Mode = "sas" | "sss" | "right";
const RAD = Math.PI / 180;
const f = (x: number) => (Math.round(x * 100) / 100).toString().replace(".", ",");
const num = (s: string) => Number(s.replace(",", "."));

interface Solved {
  a: number; b: number; c: number; A: number; B: number; C: number;
  area: number; perimeter: number; steps: string[];
}

/** Решение треугольника. Стороны a, b, c лежат напротив углов A, B, C. */
function solve(mode: Mode, v: { a: string; b: string; c: string; C: string; known: "legs" | "leg-hyp" }, ky: boolean): Solved | string {
  const t = (ru: string, kg: string) => (ky ? kg : ru);
  const a = num(v.a), b = num(v.b), c0 = num(v.c), C0 = num(v.C);
  const bad = (x: number) => !Number.isFinite(x) || x <= 0;
  const clean = (x: number) => Math.round(x * 1e9) / 1e9;
  let sa: number, sb: number, sc: number, A: number, B: number, C: number;
  const steps: string[] = [];

  if (mode === "sas") {
    if (bad(a) || bad(b)) return t("Введите положительные длины сторон a и b.", "a жана b жактарынын оң узундугун киргизиңиз.");
    if (!(C0 > 0 && C0 < 180)) return t("Угол C должен быть больше 0° и меньше 180°.", "C бурчу 0°дан чоң жана 180°дан кичине болушу керек.");
    sa = a; sb = b; C = C0;
    sc = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(C * RAD));
    A = Math.acos((b * b + sc * sc - a * a) / (2 * b * sc)) / RAD;
    B = 180 - A - C;
    steps.push(
      t("Известны две стороны и угол между ними → теорема косинусов.", "Эки жагы жана алардын ортосундагы бурч белгилүү → косинустар теоремасы."),
      `c² = a² + b² − 2·a·b·cos C = ${f(a)}² + ${f(b)}² − 2·${f(a)}·${f(b)}·cos ${f(C)}° = ${f(sc * sc)}`,
      `c = √${f(sc * sc)} ≈ ${f(sc)}`,
      t("Угол A — по теореме косинусов:", "A бурчу — косинустар теоремасы боюнча:"),
      `cos A = (b² + c² − a²) / (2·b·c) = ${f((b * b + sc * sc - a * a) / (2 * b * sc))}  →  A ≈ ${f(A)}°`,
      t("Сумма углов треугольника 180°:", "Үч бурчтуктун бурчтарынын суммасы 180°:"),
      `B = 180° − A − C = 180° − ${f(A)}° − ${f(C)}° ≈ ${f(B)}°`,
    );
  } else if (mode === "sss") {
    if (bad(a) || bad(b) || bad(c0)) return t("Введите положительные длины трёх сторон.", "Үч жактын оң узундугун киргизиңиз.");
    if (a + b <= c0 || a + c0 <= b || b + c0 <= a) return t("Такого треугольника нет: каждая сторона должна быть меньше суммы двух других.", "Мындай үч бурчтук жок: ар бир жак башка экөөнүн суммасынан кичине болушу керек.");
    sa = a; sb = b; sc = c0;
    A = Math.acos((b * b + sc * sc - a * a) / (2 * b * sc)) / RAD;
    B = Math.acos((a * a + sc * sc - b * b) / (2 * a * sc)) / RAD;
    C = 180 - A - B;
    steps.push(
      t("Известны три стороны → углы по теореме косинусов.", "Үч жагы белгилүү → бурчтар косинустар теоремасы боюнча."),
      `cos A = (b² + c² − a²) / (2·b·c) → A ≈ ${f(A)}°`,
      `cos B = (a² + c² − b²) / (2·a·c) → B ≈ ${f(B)}°`,
      `C = 180° − A − B ≈ ${f(C)}°`,
    );
  } else if (v.known === "legs") {
    if (bad(a) || bad(b)) return t("Введите положительные длины катетов a и b.", "a жана b катеттеринин оң узундугун киргизиңиз.");
    sa = a; sb = b; C = 90;
    sc = Math.hypot(a, b);
    A = Math.atan2(a, b) / RAD;
    B = 90 - A;
    steps.push(
      t("Прямоугольный треугольник, прямой угол C = 90°. Известны катеты → теорема Пифагора.", "Тик бурчтуу үч бурчтук, тик бурч C = 90°. Катеттери белгилүү → Пифагор теоремасы."),
      `c² = a² + b² = ${f(a)}² + ${f(b)}² = ${f(sc * sc)}`,
      `c = √${f(sc * sc)} ≈ ${f(sc)}`,
      `tg A = a / b = ${f(a / b)}  →  A ≈ ${f(A)}°`,
      `B = 90° − A ≈ ${f(B)}°`,
    );
  } else {
    if (bad(a) || bad(c0)) return t("Введите положительные длины катета a и гипотенузы c.", "a катетинин жана c гипотенузасынын оң узундугун киргизиңиз.");
    if (c0 <= a) return t("Гипотенуза всегда длиннее катета: c должна быть больше a.", "Гипотенуза ар дайым катеттен узун: c a дан чоң болушу керек.");
    sa = a; sc = c0; C = 90;
    sb = Math.sqrt(c0 * c0 - a * a);
    A = Math.asin(a / c0) / RAD;
    B = 90 - A;
    steps.push(
      t("Прямоугольный треугольник. Известны катет и гипотенуза → второй катет по теореме Пифагора.", "Тик бурчтуу үч бурчтук. Катет жана гипотенуза белгилүү → экинчи катет Пифагор теоремасы боюнча."),
      `b² = c² − a² = ${f(c0)}² − ${f(a)}² = ${f(sb * sb)}`,
      `b = √${f(sb * sb)} ≈ ${f(sb)}`,
      `sin A = a / c = ${f(a / c0)}  →  A ≈ ${f(A)}°`,
      `B = 90° − A ≈ ${f(B)}°`,
    );
  }
  const p = (sa + sb + sc) / 2;
  const area = Math.sqrt(Math.max(0, p * (p - sa) * (p - sb) * (p - sc)));
  steps.push(t("Площадь по формуле Герона:", "Аянты Герон формуласы боюнча:"), `S = √(p·(p−a)·(p−b)·(p−c)), p = ${f(p)}  →  S ≈ ${f(area)}`);
  return { a: clean(sa), b: clean(sb), c: clean(sc), A: clean(A), B: clean(B), C: clean(C), area: clean(area), perimeter: clean(sa + sb + sc), steps };
}

function kind(r: Solved, ky: boolean) {
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-6 * Math.max(1, x, y);
  const maxA = Math.max(r.A, r.B, r.C);
  const byAngle = Math.abs(maxA - 90) < 1e-6 ? (ky ? "тик бурчтуу" : "прямоугольный") : maxA > 90 ? (ky ? "тар бурчтуу" : "тупоугольный") : ky ? "курч бурчтуу" : "остроугольный";
  const bySide = eq(r.a, r.b) && eq(r.b, r.c) ? (ky ? "тең жактуу" : "равносторонний") : eq(r.a, r.b) || eq(r.b, r.c) || eq(r.a, r.c) ? (ky ? "тең капталдуу" : "равнобедренный") : ky ? "ар жактуу" : "разносторонний";
  return `${byAngle}, ${bySide}`;
}

export default function TriangleScene() {
  const { lang, t } = useL();
  const [mode, setMode] = useState<Mode>("sas");
  const [known, setKnown] = useState<"legs" | "leg-hyp">("legs");
  const [v, setV] = useState({ a: "34", b: "55", c: "60", C: "60" });
  const res = useMemo(() => solve(mode, { ...v, known }, lang === "ky"), [mode, v, known, lang]);
  const ok = typeof res !== "string";
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });

  const inp = (k: keyof typeof v, label: string, unit: string) => (
    <Field label={`${label}, ${unit}`}>
      <input className="field" inputMode="decimal" value={v[k]} onChange={set(k)} />
    </Field>
  );
  const unit = t("см", "см");

  return (
    <LabLayout
      title={t("Треугольник: найди сторону и углы", "Үч бурчтук: жагын жана бурчтарын тап")}
      desc={t("Стороны a, b, c лежат напротив углов A, B, C. Введите известное — остальное считается по формулам.", "a, b, c жактары A, B, C бурчтарына каршы жатат. Белгилүүсүн киргизиңиз — калганы формулалар боюнча эсептелет.")}
      stage={<Stage camera={[0, 0.8, 6]} minDistance={3} maxDistance={10}>{ok && <TriModel r={res} />}</Stage>}
    >
      <Chips
        value={mode}
        onChange={setMode}
        options={[
          { value: "sas", label: t("2 стороны + угол", "2 жак + бурч") },
          { value: "sss", label: t("3 стороны", "3 жак") },
          { value: "right", label: t("Прямоугольный", "Тик бурчтуу") },
        ]}
      />
      {mode === "right" && (
        <Chips value={known} onChange={setKnown} options={[{ value: "legs", label: t("Два катета", "Эки катет") }, { value: "leg-hyp", label: t("Катет и гипотенуза", "Катет жана гипотенуза") }]} />
      )}
      <div className="grid grid-cols-2 gap-x-3">
        {mode === "sas" && (<>{inp("a", t("Сторона a", "a жагы"), unit)}{inp("b", t("Сторона b", "b жагы"), unit)}{inp("C", t("Угол C между a и b", "a менен b ортосундагы C бурчу"), "°")}</>)}
        {mode === "sss" && (<>{inp("a", t("Сторона a", "a жагы"), unit)}{inp("b", t("Сторона b", "b жагы"), unit)}{inp("c", t("Сторона c", "c жагы"), unit)}</>)}
        {mode === "right" && known === "legs" && (<>{inp("a", t("Катет a", "a катети"), unit)}{inp("b", t("Катет b", "b катети"), unit)}</>)}
        {mode === "right" && known === "leg-hyp" && (<>{inp("a", t("Катет a", "a катети"), unit)}{inp("c", t("Гипотенуза c", "c гипотенузасы"), unit)}</>)}
      </div>
      {!ok ? (
        <Notice tone="warn">{res}</Notice>
      ) : (
        <>
          <Readout
            items={[
              { k: t("Сторона a", "a жагы"), v: `${f(res.a)} ${unit}` },
              { k: t("Сторона b", "b жагы"), v: `${f(res.b)} ${unit}` },
              { k: t("Сторона c", "c жагы"), v: `${f(res.c)} ${unit}` },
              { k: t("Периметр", "Периметри"), v: `${f(res.perimeter)} ${unit}` },
              { k: t("Угол A", "A бурчу"), v: `${f(res.A)}°` },
              { k: t("Угол B", "B бурчу"), v: `${f(res.B)}°` },
              { k: t("Угол C", "C бурчу"), v: `${f(res.C)}°` },
              { k: t("Площадь", "Аянты"), v: `${f(res.area)} ${unit}²` },
            ]}
          />
          <div className="text-[13px] text-muted">{t("Вид треугольника", "Үч бурчтуктун түрү")}: <b className="text-fg">{kind(res, lang === "ky")}</b></div>
          <div className="rounded-2xl bg-card-2 p-3">
            <div className="font-bold text-[14px] mb-1.5">{t("Решение по шагам", "Кадамдар менен чыгарылышы")}</div>
            <ol className="grid gap-1.5 text-[13px] leading-snug list-none">
              {res.steps.map((s, i) => (
                <li key={i} className={/[=≈]/.test(s) ? "font-mono text-[12.5px] bg-card rounded-lg px-2 py-1 break-words" : "text-muted"}>{s}</li>
              ))}
            </ol>
          </div>
        </>
      )}
    </LabLayout>
  );
}

function TriModel({ r }: { r: Solved }) {
  const g = useMemo(() => {
    // C в начале координат, сторона a вдоль оси x, A над осью.
    const C = r.C * RAD;
    const P = { C: [0, 0], B: [r.a, 0], A: [r.b * Math.cos(C), r.b * Math.sin(C)] } as const;
    const xs = [P.C[0], P.B[0], P.A[0]], ys = [P.C[1], P.B[1], P.A[1]];
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const s = 3.6 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const m = (p: readonly number[]) => new THREE.Vector3((p[0] - cx) * s, (p[1] - cy) * s, 0);
    const A = m(P.A), B = m(P.B), Cv = m(P.C);
    const shape = new THREE.Shape([new THREE.Vector2(A.x, A.y), new THREE.Vector2(B.x, B.y), new THREE.Vector2(Cv.x, Cv.y)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
    geo.translate(0, 0, -0.07);
    const edges = new THREE.EdgesGeometry(geo);
    const mid = (p: THREE.Vector3, q: THREE.Vector3, off: number) => {
      const d = new THREE.Vector3().addVectors(p, q).multiplyScalar(0.5);
      const cen = new THREE.Vector3((A.x + B.x + Cv.x) / 3, (A.y + B.y + Cv.y) / 3, 0);
      return d.add(d.clone().sub(cen).normalize().multiplyScalar(off));
    };
    const out = (p: THREE.Vector3, off: number) => {
      const cen = new THREE.Vector3((A.x + B.x + Cv.x) / 3, (A.y + B.y + Cv.y) / 3, 0);
      return p.clone().add(p.clone().sub(cen).normalize().multiplyScalar(off));
    };
    return { geo, edges, A, B, C: Cv, la: mid(B, Cv, 0.35), lb: mid(Cv, A, 0.35), lc: mid(A, B, 0.35), vA: out(A, 0.3), vB: out(B, 0.3), vC: out(Cv, 0.3) };
  }, [r]);
  const tag = "px-1.5 py-0.5 rounded-md text-[12px] font-bold whitespace-nowrap pointer-events-none select-none";
  const lab = (pos: THREE.Vector3, text: string, cls: string) => (
    <Html position={pos} center zIndexRange={[10, 0]}>
      <div className={`${tag} ${cls}`}>{text}</div>
    </Html>
  );
  return (
    <group>
      <mesh geometry={g.geo}>
        <meshStandardMaterial color="#5B52FF" transparent opacity={0.85} roughness={0.5} />
      </mesh>
      <lineSegments geometry={g.edges}>
        <lineBasicMaterial color="#E9E3FF" />
      </lineSegments>
      {lab(g.la, `a = ${f(r.a)}`, "bg-[#22D3EE]/90 text-black")}
      {lab(g.lb, `b = ${f(r.b)}`, "bg-[#F59E0B]/90 text-black")}
      {lab(g.lc, `c = ${f(r.c)}`, "bg-[#10B981]/90 text-black")}
      {lab(g.vA, `A ${f(r.A)}°`, "bg-black/60 text-white")}
      {lab(g.vB, `B ${f(r.B)}°`, "bg-black/60 text-white")}
      {lab(g.vC, `C ${f(r.C)}°`, "bg-black/60 text-white")}
    </group>
  );
}
