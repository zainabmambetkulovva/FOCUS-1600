"use client";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Button } from "@/components/ui";
import { Part } from "../Part";
import { LabLayout, Stage } from "../Stage";
import { PartList, Readout, Slider, useL, useQ, type PartInfo } from "../kit";

const BLUE = "#4C7BE0", RED = "#E5484D";
const tube = (pts: [number, number, number][], r: number, seg: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, Math.max(8, Math.round(14 * seg)), false);

export default function HeartScene() {
  const { t } = useL();
  const [sel, setSel] = useState<string | null>(null);
  const [beat, setBeat] = useState(true);
  const [bpm, setBpm] = useState(70);
  const [step, setStep] = useState(-1);
  const flow = ["vcava", "ra", "rv", "pa", "pv", "la", "lv", "aorta"];
  const parts: PartInfo[] = [
    { id: "vcava", title: t("Полые вены", "Көңдөй веналар"), color: BLUE, text: t("Верхняя и нижняя полые вены несут в правое предсердие кровь от всего тела — с малым содержанием кислорода.", "Үстүнкү жана астыңкы көңдөй веналар бүт денеден кычкылтеги аз канды оң жүрөкчөгө алып келет.") },
    { id: "ra", title: t("Правое предсердие", "Оң жүрөкчө"), color: BLUE, text: t("Принимает кровь из полых вен и через трёхстворчатый клапан передаёт в правый желудочек.", "Көңдөй веналардан кан кабыл алып, үч капкакчалуу клапан аркылуу оң карынчага өткөрөт.") },
    { id: "rv", title: t("Правый желудочек", "Оң карынча"), color: BLUE, text: t("Выталкивает кровь в лёгочную артерию — в малый (лёгочный) круг кровообращения.", "Канды өпкө артериясына — кан айлануунун кичи (өпкө) тегерегине — түртөт.") },
    { id: "pa", title: t("Лёгочная артерия", "Өпкө артериясы"), color: BLUE, text: t("Единственная артерия, по которой течёт венозная кровь: несёт её к лёгким, где кровь насыщается кислородом.", "Веналык кан агып өткөн бирден-бир артерия: канды өпкөгө алып барат, ал жерде кан кычкылтекке байыйт.") },
    { id: "pv", title: t("Лёгочные вены", "Өпкө веналары"), color: RED, text: t("Возвращают из лёгких в левое предсердие кровь, обогащённую кислородом (единственные вены с артериальной кровью).", "Өпкөдөн кычкылтекке байыган канды сол жүрөкчөгө кайтарат (артериялык кан агуучу бирден-бир веналар).") },
    { id: "la", title: t("Левое предсердие", "Сол жүрөкчө"), color: RED, text: t("Принимает кровь из лёгочных вен и через двустворчатый (митральный) клапан передаёт в левый желудочек.", "Өпкө веналарынан кан кабыл алып, эки капкакчалуу (митралдык) клапан аркылуу сол карынчага өткөрөт.") },
    { id: "lv", title: t("Левый желудочек", "Сол карынча"), color: RED, text: t("Самая мощная камера с самой толстой стенкой: выталкивает кровь в аорту — в большой круг кровообращения.", "Эң күчтүү камера, дубалы эң калың: канды аортага — кан айлануунун чоң тегерегине — түртөт.") },
    { id: "aorta", title: t("Аорта", "Аорта"), color: RED, text: t("Самая крупная артерия: от неё кровь с кислородом расходится ко всем органам тела.", "Эң чоң артерия: андан кычкылтеги бар кан бардык органдарга тарайт.") },
  ];
  const next = () => {
    const s = (step + 1) % flow.length;
    setStep(s);
    setSel(flow[s]);
  };
  return (
    <LabLayout
      title={t("Сердце", "Жүрөк")}
      desc={t("Схематичная модель (не анатомически точная). Синий цвет — кровь с малым содержанием кислорода, красный — с кислородом. Касайтесь деталей.", "Схемалык модель (анатомиялык так эмес). Көк түс — кычкылтеги аз кан, кызыл — кычкылтеги бар кан. Бөлүктөрүнө тийиңиз.")}
      stage={<Stage animated={beat} camera={[0, 0.4, 5.4]} minDistance={3} maxDistance={9}><HeartModel parts={parts} sel={sel} onSel={setSel} beat={beat} bpm={bpm} /></Stage>}
    >
      <PartList parts={parts} selected={sel} onSelect={(id) => { setSel(id); setStep(id ? flow.indexOf(id) : -1); }} />
      <div className="flex gap-2 flex-wrap items-center">
        <Button size="sm" variant="primary" onClick={next}>{t("Путь крови: следующий шаг", "Кан жолу: кийинки кадам")}</Button>
        <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={beat} onChange={(e) => setBeat(e.target.checked)} />{t("Сокращения", "Кагуу")}</label>
      </div>
      <Slider label={t("Частота сокращений", "Кагуу жыштыгы")} value={bpm} min={40} max={180} step={5} unit={t("уд/мин", "согуу/мүн")} onChange={setBpm} />
      <Readout items={[{ k: t("Один цикл", "Бир цикл"), v: `${(60 / bpm).toFixed(2).replace(".", ",")} ${t("с", "с")}` }, { k: t("Покой взрослого", "Чоң кишинин эс алуусу"), v: t("≈ 60–100 уд/мин", "≈ 60–100 согуу/мүн") }]} />
      <div className="text-[13px] text-muted leading-snug">{t("Порядок: полые вены → правое предсердие → правый желудочек → лёгочная артерия → лёгкие → лёгочные вены → левое предсердие → левый желудочек → аорта.", "Тартиби: көңдөй веналар → оң жүрөкчө → оң карынча → өпкө артериясы → өпкө → өпкө веналары → сол жүрөкчө → сол карынча → аорта.")}</div>
    </LabLayout>
  );
}

function HeartModel({ parts, sel, onSel, beat, bpm }: { parts: PartInfo[]; sel: string | null; onSel: (id: string | null) => void; beat: boolean; bpm: number }) {
  const { seg } = useQ();
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const ph = (clock.elapsedTime * bpm) / 60;
    // двойной толчок: предсердия, затем желудочки (упрощённо)
    const k = beat ? 1 + 0.045 * Math.max(0, Math.sin(ph * 2 * Math.PI)) ** 2 : 1;
    g.current.scale.setScalar(k);
  });
  const geo = useMemo(() => ({
    vc: tube([[-0.85, 1.9, 0], [-0.8, 1.1, 0], [-0.7, 0.7, 0]], 0.17, seg),
    ivc: tube([[-0.7, 0.35, 0], [-0.78, -0.4, 0], [-0.8, -1.6, 0]], 0.17, seg),
    pa: tube([[-0.2, 0.2, 0.4], [-0.05, 0.9, 0.45], [0.35, 1.45, 0.3], [0.9, 1.6, 0.1]], 0.16, seg),
    aorta: tube([[0.25, 0.3, -0.05], [0.2, 1.2, -0.1], [-0.15, 1.85, -0.1], [-0.6, 1.6, -0.2], [-0.75, 1.0, -0.25]], 0.2, seg),
    pv: tube([[0.95, 0.8, -0.2], [1.5, 0.95, -0.2], [1.9, 1.0, -0.2]], 0.14, seg),
  }), [seg]);
  const w = Math.max(16, Math.round(32 * seg));
  const p = { sel, onSel };
  const L = (id: string) => parts.find((x) => x.id === id)?.title;
  return (
    <group ref={g} position={[0, -0.2, 0]}>
      <Part id="vcava" color={BLUE} label={L("vcava")} {...p}><primitive object={geo.vc} attach="geometry" /></Part>
      <Part id="vcava" color={BLUE} {...p}><primitive object={geo.ivc} attach="geometry" /></Part>
      <Part id="ra" color={BLUE} position={[-0.6, 0.5, 0]} scale={[0.55, 0.55, 0.5]} label={L("ra")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="rv" color={BLUE} position={[-0.3, -0.45, 0.2]} scale={[0.6, 0.85, 0.55]} label={L("rv")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="pa" color={BLUE} label={L("pa")} {...p}><primitive object={geo.pa} attach="geometry" /></Part>
      <Part id="pv" color={RED} label={L("pv")} {...p}><primitive object={geo.pv} attach="geometry" /></Part>
      <Part id="la" color={RED} position={[0.6, 0.6, -0.15]} scale={[0.5, 0.5, 0.45]} label={L("la")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="lv" color={RED} position={[0.4, -0.5, -0.1]} scale={[0.75, 1.05, 0.65]} label={L("lv")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="aorta" color={RED} label={L("aorta")} {...p}><primitive object={geo.aorta} attach="geometry" /></Part>
    </group>
  );
}
