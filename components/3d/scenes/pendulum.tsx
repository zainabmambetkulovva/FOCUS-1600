"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { Button } from "@/components/ui";
import { LabLayout, Stage } from "../Stage";
import { Chips, Readout, Slider, useL, useQ } from "../kit";

const PLANETS = { earth: 9.81, moon: 1.62, mars: 3.71, jupiter: 24.79 } as const;
type Planet = keyof typeof PLANETS;
const f = (x: number, d = 2) => x.toFixed(d).replace(".", ",");

export default function PendulumScene() {
  const { t } = useL();
  const [L, setL] = useState(1);
  const [m, setM] = useState(1);
  const [th0, setTh0] = useState(30);
  const [planet, setPlanet] = useState<Planet>("earth");
  const [run, setRun] = useState(true);
  const [T, setT] = useState<number | null>(null);
  const g = PLANETS[planet];
  useEffect(() => setT(null), [L, th0, planet]);

  const T0 = 2 * Math.PI * Math.sqrt(L / g);
  const a = th0 * (Math.PI / 180);
  const Tc = T0 * (1 + (a * a) / 16 + (11 * a ** 4) / 3072);
  const vmax = Math.sqrt(2 * g * L * (1 - Math.cos(a)));
  const E = m * g * L * (1 - Math.cos(a));

  return (
    <LabLayout
      title={t("Маятник на нити", "Жиптеги термелүүчү дене")}
      desc={t("Груз колеблется по закону движения, без подгонки под формулу: период измеряется по ходу симуляции и сравнивается с формулой T = 2π√(L/g).", "Жүк кыймыл мыйзамы боюнча термелет, формулага ылайыкташтыруусуз: мөөнөт симуляция жүрүшүндө өлчөнүп, T = 2π√(L/g) формуласы менен салыштырылат.")}
      stage={<Stage animated={run} camera={[0, 1.6, 5.6]} target={[0, 1.5, 0]} minDistance={3} maxDistance={14}><Sim key={`${L}-${th0}-${g}`} L={L} m={m} th0={a} g={g} run={run} onPeriod={setT} /></Stage>}
    >
      <Chips value={planet} onChange={setPlanet} options={[{ value: "earth", label: t("Земля", "Жер") }, { value: "moon", label: t("Луна", "Ай") }, { value: "mars", label: t("Марс", "Марс") }, { value: "jupiter", label: t("Юпитер", "Юпитер") }]} />
      <Slider label={t("Длина нити L", "Жиптин узундугу L")} value={L} min={0.3} max={2} step={0.1} unit={t("м", "м")} digits={1} onChange={setL} />
      <Slider label={t("Масса груза m", "Жүктүн массасы m")} value={m} min={0.1} max={2} step={0.1} unit={t("кг", "кг")} digits={1} onChange={setM} />
      <Slider label={t("Начальный угол", "Баштапкы бурч")} value={th0} min={5} max={80} step={5} unit="°" onChange={setTh0} />
      <div className="flex gap-2"><Button size="sm" onClick={() => setRun(!run)}>{run ? t("Пауза", "Пауза") : t("Продолжить", "Улантуу")}</Button></div>
      <Readout
        items={[
          { k: t("g на небесном теле", "g асман телосунда"), v: `${f(g)} ${t("м/с²", "м/с²")}` },
          { k: t("T по формуле 2π√(L/g)", "T формула боюнча 2π√(L/g)"), v: `${f(T0)} ${t("с", "с")}`, hint: t("для малых углов", "кичине бурчтар үчүн") },
          { k: t("T с поправкой на угол", "Бурчка оңдолгон T"), v: `${f(Tc)} ${t("с", "с")}` },
          { k: t("T измерено в симуляции", "Симуляцияда өлчөнгөн T"), v: T === null ? "…" : `${f(T)} ${t("с", "с")}` },
          { k: t("Частота 1/T", "Жыштык 1/T"), v: `${f(1 / T0)} ${t("Гц", "Гц")}` },
          { k: t("Макс. скорость", "Макс. ылдамдык"), v: `${f(vmax)} ${t("м/с", "м/с")}` },
          { k: t("Энергия", "Энергия"), v: `${f(E)} ${t("Дж", "Дж")}`, hint: "m·g·L·(1−cos θ₀)" },
        ]}
      />
      <div className="text-[13px] text-muted leading-snug">{t("Попробуйте: измените массу — период не изменится. Увеличьте длину в 4 раза — период вырастет в 2 раза. На Луне (g меньше) период больше. При больших углах период чуть больше формулы для малых углов.", "Байкап көрүңүз: массаны өзгөртсөңүз — мөөнөт өзгөрбөйт. Узундукту 4 эсе чоңойтсоңуз — мөөнөт 2 эсе өсөт. Айда (g кичине) мөөнөт чоңураак. Чоң бурчтарда мөөнөт кичине бурчтардын формуласынан бир аз чоңураак.")}</div>
    </LabLayout>
  );
}

function Sim({ L, m, th0, g, run, onPeriod }: { L: number; m: number; th0: number; g: number; run: boolean; onPeriod: (t: number) => void }) {
  const { seg } = useQ();
  const grp = useRef<THREE.Group>(null);
  const st = useRef({ th: th0, w: 0, time: 0, last: -1 });
  const len = L * 1.5; // 1 м = 1,5 условной единицы
  const pivotY = 2.5;
  useFrame((_, delta) => {
    if (!run) return;
    const s = st.current;
    const dt0 = Math.min(delta, 0.05);
    const n = Math.ceil(dt0 / (1 / 240));
    const dt = dt0 / n;
    for (let i = 0; i < n; i++) {
      const prev = s.th;
      s.w += (-(g / L) * Math.sin(s.th)) * dt; // θ'' = −(g/L)·sin θ
      s.th += s.w * dt;
      s.time += dt;
      if (prev < 0 && s.th >= 0 && s.w > 0) {
        if (s.last >= 0) onPeriod(s.time - s.last);
        s.last = s.time;
      }
    }
    if (grp.current) grp.current.rotation.z = s.th;
  });
  const arc = useMemo(() => Array.from({ length: 49 }, (_, i) => { const a = -th0 + (i / 48) * 2 * th0; return new THREE.Vector3(Math.sin(a) * len, -Math.cos(a) * len, 0); }), [th0, len]);
  const r = 0.16 + 0.1 * Math.cbrt(m);
  return (
    <group position={[0, pivotY, 0]}>
      <mesh position={[0, 0.05, 0]}><boxGeometry args={[1.6, 0.1, 0.4]} /><meshStandardMaterial color="#566083" /></mesh>
      <Line points={arc} color="#6B7390" lineWidth={1} dashed dashSize={0.1} gapSize={0.1} />
      <Line points={[new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -len - 0.3, 0)]} color="#3a4160" lineWidth={1} dashed dashSize={0.08} gapSize={0.08} />
      <group ref={grp} rotation={[0, 0, th0]}>
        <mesh position={[0, -len / 2, 0]}><cylinderGeometry args={[0.015, 0.015, len, 6]} /><meshStandardMaterial color="#E2E8F0" /></mesh>
        <mesh position={[0, -len, 0]}><sphereGeometry args={[r, Math.max(14, Math.round(28 * seg)), Math.max(14, Math.round(28 * seg))]} /><meshStandardMaterial color="#F472B6" roughness={0.35} metalness={0.2} /></mesh>
      </group>
    </group>
  );
}
