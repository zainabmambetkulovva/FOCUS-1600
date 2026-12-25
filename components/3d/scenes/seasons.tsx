"use client";
import { useMemo, useState } from "react";
import * as THREE from "three";
import { Line } from "@react-three/drei";
import { LabLayout, Stage } from "../Stage";
import { Readout, Slider, useL, useQ } from "../kit";
import { useEarthTexture } from "./earth";

const TILT = 23.44;
const D2R = Math.PI / 180;
const MONTHS_RU = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const MONTHS_KY = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];

/** День года → (месяц, число) для невисокосного года. */
function dateOf(day: number) {
  const len = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let d = day;
  for (let m = 0; m < 12; m++) {
    if (d <= len[m]) return { m, d };
    d -= len[m];
  }
  return { m: 11, d: 31 };
}

/** Склонение Солнца (широта, над которой Солнце в зените), приближённая формула. */
const declination = (day: number) => TILT * Math.sin(((2 * Math.PI) / 365) * (day - 80));

export default function SeasonsScene() {
  const { t, lang } = useL();
  const [day, setDay] = useState(172); // около июньского солнцестояния
  const dec = declination(day);
  const { m, d } = dateOf(day);
  const season = (north: boolean) => {
    // Астрономические сезоны по склонению и его направлению (равноденствия около дней 80 и 266, солнцестояния 172 и 355).
    const spring = day >= 80 && day < 172, summer = day >= 172 && day < 266, autumn = day >= 266 && day < 355;
    const s = spring ? "spring" : summer ? "summer" : autumn ? "autumn" : "winter";
    const flip: Record<string, string> = { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" };
    const x = north ? s : flip[s];
    return { spring: t("весна", "жаз"), summer: t("лето", "жай"), autumn: t("осень", "күз"), winter: t("зима", "кыш") }[x]!;
  };
  return (
    <LabLayout
      title={t("Времена года и наклон оси", "Жыл мезгилдери жана огунун оогондугу")}
      desc={t("Ось Земли наклонена на 23,44° и сохраняет направление при движении по орбите. Поэтому полушария освещены по-разному.", "Жердин огу 23,44°га оогон жана орбита боюнча кыймылдаганда багытын сактайт. Ошондуктан жарым шарлар ар башкача жарыктанат.")}
      stage={<Stage lights={false} camera={[0, 7.5, 7]} minDistance={4} maxDistance={16}><Orbit day={day} /></Stage>}
    >
      <Slider label={t("День года", "Жылдын күнү")} value={day} min={1} max={365} onChange={setDay} />
      <div className="text-[14px]">{d} {(lang === "ky" ? MONTHS_KY : MONTHS_RU)[m]}</div>
      <Readout
        items={[
          { k: t("Солнце в зените над", "Күн зенитте"), v: `${dec >= 0 ? "" : "−"}${Math.abs(dec).toFixed(1).replace(".", ",")}° ${dec >= 0 ? t("с. ш.", "түн. кеңдик") : t("ю. ш.", "түш. кеңдик")}` },
          { k: t("Наклон оси", "Огунун оогондугу"), v: "23,44°" },
          { k: t("Северное полушарие", "Түндүк жарым шар"), v: season(true) },
          { k: t("Южное полушарие", "Түштүк жарым шар"), v: season(false) },
        ]}
      />
      <div className="text-[13px] text-muted leading-snug">
        {t("Около 21 марта и 23 сентября (равноденствия) Солнце в зените над экватором. Около 21 июня — над северным тропиком (23,44° с. ш.), около 22 декабря — над южным. Склонение здесь считается приближённой формулой; границы сезонов — астрономические.", "Болжол менен 21-мартта жана 23-сентябрда (күн-түн теңелүү) Күн экватордун үстүндө зенитте болот. 21-июнда — түндүк тропиктин, 22-декабрда — түштүк тропиктин үстүндө. Оогондук бул жерде жакындатылган формула менен эсептелет; мезгилдердин чектери — астрономиялык.")}
      </div>
    </LabLayout>
  );
}

function Orbit({ day }: { day: number }) {
  const tex = useEarthTexture();
  const { seg } = useQ();
  const n = Math.round(48 * seg);
  const R = 3.8;
  // Положение Земли: в день ~80 (март) — равноденствие. Угол орбиты от дня 80.
  const ang = ((day - 80) / 365) * 2 * Math.PI;
  const pos = useMemo(() => new THREE.Vector3(Math.cos(ang) * R, 0, -Math.sin(ang) * R), [ang]);
  // Направление наклона неизменно в пространстве: северный полюс наклонён от Солнца в декабре и к Солнцу в июне.
  // В день 172 (июнь) Земля в точке ang=π/2 (z=−R); ось должна быть наклонена к Солнцу (к центру): к +z.
  const tilt = useMemo(() => new THREE.Euler(TILT * D2R, 0, 0), []);
  const orbit = useMemo(() => Array.from({ length: 129 }, (_, i) => new THREE.Vector3(Math.cos((i / 128) * 2 * Math.PI) * R, 0, -Math.sin((i / 128) * 2 * Math.PI) * R)), []);
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.7, n, n / 2]} />
        <meshBasicMaterial color="#FFD166" />
      </mesh>
      <pointLight position={[0, 0, 0]} intensity={45} distance={0} decay={2} color="#FFF1CC" />
      <Line points={orbit} color="#6B7390" lineWidth={1} dashed dashSize={0.2} gapSize={0.15} />
      <group position={pos}>
        <group rotation={tilt}>
          <mesh>
            <sphereGeometry args={[0.95, n, n / 2]} />
            <meshStandardMaterial map={tex ?? undefined} color={tex ? "#ffffff" : "#2c6fb3"} roughness={0.8} />
          </mesh>
          <Line points={[new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, 1.6, 0)]} color="#F472B6" lineWidth={2} />
        </group>
      </group>
    </group>
  );
}
