"use client";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { LabLayout, Stage } from "../Stage";
import { Chips, Readout, Slider, useL, useQ } from "../kit";

type V = [number, number, number];
interface Mol {
  id: string;
  formula: string;
  ru: string; ky: string;
  atoms: { el: "H" | "C" | "N" | "O"; p: V }[];
  bonds: [number, number, 1 | 2][];
  geomRu: string; geomKy: string;
  angle: string;
  bondRu: string; bondKy: string;
  polarRu: string; polarKy: string;
}

const D = Math.PI / 180;
const tetra = (b: number): V[] => [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(([x, y, z]) => [(x * b) / Math.sqrt(3), (y * b) / Math.sqrt(3), (z * b) / Math.sqrt(3)] as V);
// Длины связей в ангстремах (справочные значения), геометрия по экспериментальным углам.
const nh3 = (() => {
  const b = 1.01, cosPhi = Math.sqrt((2 * Math.cos(107.8 * D) + 1) / 3), sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
  return [0, 120, 240].map((a) => [b * sinPhi * Math.cos(a * D), -b * cosPhi, b * sinPhi * Math.sin(a * D)] as V);
})();

const MOLS: Mol[] = [
  { id: "h2o", formula: "H₂O", ru: "Вода", ky: "Суу", atoms: [{ el: "O", p: [0, 0, 0] }, { el: "H", p: [0.96 * Math.sin(52.25 * D), 0.96 * Math.cos(52.25 * D), 0] }, { el: "H", p: [-0.96 * Math.sin(52.25 * D), 0.96 * Math.cos(52.25 * D), 0] }], bonds: [[0, 1, 1], [0, 2, 1]], geomRu: "угловая", geomKy: "бурчтуу", angle: "104,5°", bondRu: "ковалентная полярная", bondKy: "коваленттик уюлдуу", polarRu: "полярная молекула", polarKy: "уюлдуу молекула" },
  { id: "co2", formula: "CO₂", ru: "Углекислый газ", ky: "Көмүр кычкыл газы", atoms: [{ el: "C", p: [0, 0, 0] }, { el: "O", p: [1.16, 0, 0] }, { el: "O", p: [-1.16, 0, 0] }], bonds: [[0, 1, 2], [0, 2, 2]], geomRu: "линейная", geomKy: "сызыктуу", angle: "180°", bondRu: "ковалентная полярная (двойные связи)", bondKy: "коваленттик уюлдуу (кош байланыш)", polarRu: "неполярная молекула (дипольные моменты связей компенсируют друг друга)", polarKy: "уюлсуз молекула (байланыштардын дипольдук моменттери бири-бирин жокко чыгарат)" },
  { id: "ch4", formula: "CH₄", ru: "Метан", ky: "Метан", atoms: [{ el: "C", p: [0, 0, 0] }, ...tetra(1.09).map((p) => ({ el: "H" as const, p }))], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1], [0, 4, 1]], geomRu: "тетраэдр", geomKy: "тетраэдр", angle: "109,5°", bondRu: "ковалентная слабополярная", bondKy: "коваленттик начар уюлдуу", polarRu: "неполярная молекула", polarKy: "уюлсуз молекула" },
  { id: "nh3", formula: "NH₃", ru: "Аммиак", ky: "Аммиак", atoms: [{ el: "N", p: [0, 0, 0] }, ...nh3.map((p) => ({ el: "H" as const, p }))], bonds: [[0, 1, 1], [0, 2, 1], [0, 3, 1]], geomRu: "тригональная пирамида", geomKy: "үч бурчтуу пирамида", angle: "≈ 107,8°", bondRu: "ковалентная полярная", bondKy: "коваленттик уюлдуу", polarRu: "полярная молекула", polarKy: "уюлдуу молекула" },
  { id: "o2", formula: "O₂", ru: "Кислород", ky: "Кычкылтек", atoms: [{ el: "O", p: [0.605, 0, 0] }, { el: "O", p: [-0.605, 0, 0] }], bonds: [[0, 1, 2]], geomRu: "линейная (двухатомная)", geomKy: "сызыктуу (эки атомдуу)", angle: "—", bondRu: "ковалентная неполярная (двойная связь)", bondKy: "коваленттик уюлсуз (кош байланыш)", polarRu: "неполярная молекула", polarKy: "уюлсуз молекула" },
];

const CPK: Record<string, { c: string; r: number }> = { H: { c: "#F1F5F9", r: 0.32 }, C: { c: "#4B5563", r: 0.52 }, N: { c: "#3B5BDB", r: 0.5 }, O: { c: "#E5484D", r: 0.48 } };
const K = 1.5; // ангстрем → условные единицы

export default function MoleculeScene() {
  const { t, lang } = useL();
  const [id, setId] = useState("h2o");
  const [build, setBuild] = useState(1);
  const m = MOLS.find((x) => x.id === id)!;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    m.atoms.forEach((a) => (c[a.el] = (c[a.el] ?? 0) + 1));
    return Object.entries(c).map(([k, v]) => `${k}×${v}`).join(", ");
  }, [m]);
  return (
    <LabLayout
      title={t("Молекулы и сборка из атомов", "Молекулалар жана атомдордон түзүү")}
      desc={t("Передвиньте ползунок «Сборка»: атомы сближаются и образуют молекулу с настоящими длинами связей и углами. Шарики условного размера.", "«Түзүү» жылгычын жылдырыңыз: атомдор жакындашып, чыныгы байланыш узундуктары жана бурчтары менен молекула түзөт. Шариктердин өлчөмү шарттуу.")}
      stage={<Stage animated camera={[0, 1.5, 6]} minDistance={3} maxDistance={11}><MolModel m={m} t={build} /></Stage>}
    >
      <Chips value={id} onChange={(v) => { setId(v); setBuild(1); }} options={MOLS.map((x) => ({ value: x.id, label: x.formula }))} />
      <Slider label={t("Сборка", "Түзүү")} value={build} min={0} max={1} step={0.01} onChange={setBuild} digits={2} />
      <div className="text-[18px] font-bold">{lang === "ky" ? m.ky : m.ru} — {m.formula}</div>
      <Readout items={[{ k: t("Атомы", "Атомдор"), v: counts }, { k: t("Форма", "Формасы"), v: lang === "ky" ? m.geomKy : m.geomRu }, { k: t("Угол связей", "Байланыш бурчу"), v: m.angle }, { k: t("Связь", "Байланыш"), v: lang === "ky" ? m.bondKy : m.bondRu }]} />
      <div className="text-[13px] text-muted leading-snug">{lang === "ky" ? m.polarKy : m.polarRu}. {t("Цвета: водород — белый, углерод — серый, азот — синий, кислород — красный.", "Түстөрү: суутек — ак, көмүртек — боз, азот — көк, кычкылтек — кызыл.")}</div>
      {id === "h2o" && <div className="rounded-2xl bg-card-2 p-3 font-mono text-[13px]">2H₂ + O₂ → 2H₂O</div>}
    </LabLayout>
  );
}

function MolModel({ m, t }: { m: Mol; t: number }) {
  const { seg } = useQ();
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => {
    if (g.current) g.current.rotation.y += d * 0.35;
  });
  // начальные «разбросанные» положения — детерминированные
  const start = useMemo(() => m.atoms.map((_, i) => new THREE.Vector3(Math.cos(i * 2.4) * 3.6, Math.sin(i * 1.7) * 2.2, Math.sin(i * 2.4) * 3.6)), [m]);
  const pos = m.atoms.map((a, i) => new THREE.Vector3(...a.p).multiplyScalar(K).lerp(start[i], 1 - easeOut(t)));
  const w = Math.max(12, Math.round(28 * seg));
  const bondsOn = t > 0.9;
  return (
    <group ref={g}>
      {m.atoms.map((a, i) => (
        <mesh key={i} position={pos[i]}>
          <sphereGeometry args={[CPK[a.el].r, w, w]} />
          <meshStandardMaterial color={CPK[a.el].c} roughness={0.4} />
        </mesh>
      ))}
      {bondsOn && m.bonds.map(([i, j, o], k) => <Bond key={k} a={pos[i]} b={pos[j]} order={o} />)}
    </group>
  );
}
const easeOut = (x: number) => 1 - (1 - x) ** 3;

function Bond({ a, b, order }: { a: THREE.Vector3; b: THREE.Vector3; order: 1 | 2 }) {
  const { mid, len, quat, side } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    // сдвиг второй связи перпендикулярно оси
    const perp = Math.abs(dir.y) / len > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, perp).normalize().multiplyScalar(0.09);
    return { mid: new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), len, quat, side };
  }, [a, b]);
  const offs = order === 2 ? [side.clone(), side.clone().negate()] : [new THREE.Vector3()];
  return (
    <>
      {offs.map((o, i) => (
        <mesh key={i} position={mid.clone().add(o)} quaternion={quat}>
          <cylinderGeometry args={[0.06, 0.06, len, 10]} />
          <meshStandardMaterial color="#CBD5E1" />
        </mesh>
      ))}
    </>
  );
}
