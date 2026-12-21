"use client";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import { LabLayout, Stage } from "../Stage";
import { Readout, Slider, useL, useQ } from "../kit";
import { cn } from "@/components/ui";

/** Элементы 1–20: символ, названия, стандартная атомная масса (IUPAC, округлённо). */
const EL: { s: string; ru: string; ky: string; m: number }[] = [
  { s: "H", ru: "Водород", ky: "Суутек", m: 1.008 }, { s: "He", ru: "Гелий", ky: "Гелий", m: 4.0026 },
  { s: "Li", ru: "Литий", ky: "Литий", m: 6.94 }, { s: "Be", ru: "Бериллий", ky: "Бериллий", m: 9.0122 },
  { s: "B", ru: "Бор", ky: "Бор", m: 10.81 }, { s: "C", ru: "Углерод", ky: "Көмүртек", m: 12.011 },
  { s: "N", ru: "Азот", ky: "Азот", m: 14.007 }, { s: "O", ru: "Кислород", ky: "Кычкылтек", m: 15.999 },
  { s: "F", ru: "Фтор", ky: "Фтор", m: 18.998 }, { s: "Ne", ru: "Неон", ky: "Неон", m: 20.18 },
  { s: "Na", ru: "Натрий", ky: "Натрий", m: 22.99 }, { s: "Mg", ru: "Магний", ky: "Магний", m: 24.305 },
  { s: "Al", ru: "Алюминий", ky: "Алюминий", m: 26.982 }, { s: "Si", ru: "Кремний", ky: "Кремний", m: 28.085 },
  { s: "P", ru: "Фосфор", ky: "Фосфор", m: 30.974 }, { s: "S", ru: "Сера", ky: "Күкүрт", m: 32.06 },
  { s: "Cl", ru: "Хлор", ky: "Хлор", m: 35.45 }, { s: "Ar", ru: "Аргон", ky: "Аргон", m: 39.948 },
  { s: "K", ru: "Калий", ky: "Калий", m: 39.098 }, { s: "Ca", ru: "Кальций", ky: "Кальций", m: 40.078 },
];

/** Заполнение оболочек K, L, M, N для Z ≤ 20: 2, 8, 8, 2. */
function shells(z: number): number[] {
  const cap = [2, 8, 8, 2];
  const out: number[] = [];
  let left = z;
  for (const c of cap) {
    if (left <= 0) break;
    const n = Math.min(c, left);
    out.push(n);
    left -= n;
  }
  return out;
}

export default function AtomScene() {
  const { t, lang } = useL();
  const [z, setZ] = useState(8);
  const e = EL[z - 1];
  const sh = shells(z);
  const A = Math.round(e.m);
  const N = A - z;
  const group = z === 1 ? 1 : z === 2 ? 18 : null;
  const period = sh.length;
  const valence = sh[sh.length - 1];
  const noble = [2, 10, 18].includes(z);
  return (
    <LabLayout
      title={t("Атом: модель Бора (элементы 1–20)", "Атом: Бор модели (1–20 элементтер)")}
      desc={t("Выберите элемент. Протоны (красные) и нейтроны (серые) — в ядре, электроны движутся по оболочкам. Модель Бора упрощённая: реальные электроны образуют облака, а не орбиты.", "Элементти тандаңыз. Протондор (кызыл) жана нейтрондор (боз) — ядродо, электрондор кабыктар боюнча кыймылдайт. Бор модели жөнөкөйлөштүрүлгөн: чыныгы электрондор орбита эмес, булуттарды түзөт.")}
      stage={<Stage animated camera={[0, 2.2, 7]} minDistance={3} maxDistance={12} height="50dvh"><AtomModel z={z} n={N} shells={sh} /></Stage>}
    >
      <div className="grid grid-cols-10 gap-1">
        {EL.map((x, i) => (
          <button key={x.s} type="button" onClick={() => setZ(i + 1)} className={cn("h-10 rounded-lg text-[13px] font-bold hairline", z === i + 1 ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")} aria-label={lang === "ky" ? x.ky : x.ru}>
            {x.s}
          </button>
        ))}
      </div>
      <Slider label={t("Порядковый номер Z", "Иреттик номери Z")} value={z} min={1} max={20} onChange={setZ} />
      <div className="text-[18px] font-bold">{lang === "ky" ? e.ky : e.ru} ({e.s})</div>
      <Readout
        items={[
          { k: t("Протоны (Z)", "Протондор (Z)"), v: z },
          { k: t("Нейтроны (самый частый изотоп)", "Нейтрондор (эң көп таралган изотоп)"), v: N },
          { k: t("Электроны", "Электрондор"), v: z },
          { k: t("Атомная масса", "Атомдук массасы"), v: e.m.toString().replace(".", ",") },
          { k: t("Электроны по оболочкам", "Кабыктар боюнча электрондор"), v: sh.join(" · ") },
          { k: t("Период / группа", "Период / топ"), v: `${period}${group ? ` / ${group}` : ""}`, hint: group ? undefined : t("группа — по таблице", "топ — таблица боюнча") },
          { k: t("Внешних электронов", "Тышкы электрондор"), v: valence, hint: noble ? t("оболочка завершена", "кабык бүттү") : undefined },
        ]}
      />
      <div className="text-[13px] text-muted leading-snug">{t("Число протонов определяет элемент; в нейтральном атоме электронов столько же. Число нейтронов показано для самого распространённого изотопа (A = округлённая атомная масса). На оболочках K, L, M, N помещается до 2, 8, 8, 2 электронов у первых 20 элементов.", "Протондордун саны элементти аныктайт; нейтралдуу атомдо электрондор ошончолук. Нейтрондордун саны эң көп таралган изотоп үчүн көрсөтүлгөн (A = тегеректелген атомдук масса). Алгачкы 20 элементтин K, L, M, N кабыктарына 2, 8, 8, 2 электронго чейин батат.")}</div>
    </LabLayout>
  );
}

function AtomModel({ z, n, shells: sh }: { z: number; n: number; shells: number[] }) {
  const { seg } = useQ();
  const A = z + n;
  const nucR = 0.18 * Math.cbrt(A) + 0.1;
  const nuc = useMemo(() => {
    // протоны и нейтроны вперемешку на сферах, чтобы получилось плотное ядро
    const pts: { p: THREE.Vector3; proton: boolean }[] = [];
    for (let i = 0; i < A; i++) {
      const y = A === 1 ? 0 : 1 - (i / (A - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const R = A === 1 ? 0 : nucR * 0.62 * (0.45 + 0.55 * ((i * 7) % 5) / 4);
      pts.push({ p: new THREE.Vector3(Math.cos(th) * r * R, y * R, Math.sin(th) * r * R), proton: false });
    }
    // детерминированно распределяем: z протонов, остальные нейтроны, равномерно перемешаны
    const order = Array.from({ length: A }, (_, i) => i).sort((a, b) => ((a * 2654435761) % 1000) - ((b * 2654435761) % 1000));
    order.forEach((idx, k) => (pts[idx].proton = k < z));
    return pts;
  }, [A, z, nucR]);
  const radii = [1.2, 2.0, 2.8, 3.6];
  const els = useRef<(THREE.Mesh | null)[]>([]);
  const flat = useMemo(() => sh.flatMap((c, s) => Array.from({ length: c }, (_, i) => ({ s, i, c }))), [sh]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flat.forEach((e, k) => {
      const m = els.current[k];
      if (!m) return;
      const a = (e.i / e.c) * Math.PI * 2 + t * (1.4 / (e.s + 1));
      const r = radii[e.s];
      const tilt = e.s * 0.25;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r * Math.cos(tilt), Math.sin(a) * r * Math.sin(tilt));
    });
  });
  const w = Math.max(8, Math.round(14 * seg));
  const ring = (r: number, tilt: number) => Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * Math.cos(tilt), Math.sin(a) * r * Math.sin(tilt)); });
  const ps = Math.max(0.12, 0.3 - A * 0.004);
  return (
    <group>
      {nuc.map((x, i) => (
        <mesh key={i} position={x.p}>
          <sphereGeometry args={[ps, w, w]} />
          <meshStandardMaterial color={x.proton ? "#EF4444" : "#9CA3AF"} roughness={0.5} />
        </mesh>
      ))}
      {sh.map((_, s) => (
        <Line key={s} points={ring(radii[s], s * 0.25)} color="#566083" lineWidth={1} />
      ))}
      {flat.map((_, k) => (
        <mesh key={k} ref={(m) => { els.current[k] = m; }}>
          <sphereGeometry args={[0.11, w, w]} />
          <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={0.6} />
        </mesh>
      ))}
    </group>
  );
}
