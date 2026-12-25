"use client";
import { useState } from "react";
import { Part } from "../Part";
import { LabLayout, Stage } from "../Stage";
import { PartList, useL, useQ, type PartInfo } from "../kit";

export default function BrainScene() {
  const { t } = useL();
  const [sel, setSel] = useState<string | null>("frontal");
  const parts: PartInfo[] = [
    { id: "frontal", title: t("Лобная доля", "Маңдай бөлүгү"), color: "#4C7BE0", text: t("Планирование, принятие решений, произвольные движения, речь (центр Брока в левом полушарии у большинства людей).", "Пландоо, чечим кабыл алуу, ыктыярдуу кыймылдар, сүйлөө (көпчүлүк адамдарда сол жарым шардагы Брока борбору).") },
    { id: "parietal", title: t("Теменная доля", "Төбө бөлүгү"), color: "#E8B931", text: t("Обработка осязания, температуры, боли и положения тела в пространстве.", "Тийүү, температура, оору жана дененин мейкиндиктеги абалын иштетүү.") },
    { id: "temporal", title: t("Височная доля", "Чеке бөлүгү"), color: "#E5834D", text: t("Слух, понимание речи, память.", "Угуу, сүйлөөнү түшүнүү, эс тутум.") },
    { id: "occipital", title: t("Затылочная доля", "Желке бөлүгү"), color: "#3FB57A", text: t("Зрение: здесь обрабатываются сигналы от сетчатки глаз.", "Көрүү: бул жерде көздүн торчосунан сигналдар иштетилет.") },
    { id: "cerebellum", title: t("Мозжечок", "Мээче"), color: "#9B6BE0", text: t("Координация движений, равновесие, точность и плавность действий.", "Кыймылдарды координациялоо, тең салмактуулук, аракеттердин тактыгы жана жумшактыгы.") },
    { id: "stem", title: t("Ствол мозга", "Мээ сабагы"), color: "#8892A6", text: t("Связывает мозг со спинным мозгом; управляет дыханием, сердцебиением и сном.", "Мээни жүлүн менен байланыштырат; дем алууну, жүрөктүн согушун жана уйкуну башкарат.") },
  ];
  return (
    <LabLayout
      title={t("Головной мозг", "Баш мээ")}
      desc={t("Схематичная модель, вид сбоку (лицо справа). Две половинки — большие полушария. Форма условная, не анатомический атлас.", "Схемалык модель, каптал көрүнүшү (бет оңдо). Эки жарым — чоң жарым шарлар. Формасы шарттуу, анатомиялык атлас эмес.")}
      stage={<Stage animated={false} camera={[0.5, 1.2, 4.8]} minDistance={2.5} maxDistance={9}><BrainModel parts={parts} sel={sel} onSel={setSel} /></Stage>}
    >
      <PartList parts={parts} selected={sel} onSelect={setSel} />
      <div className="text-[13px] text-muted leading-snug">{t("Функции участков связаны между собой: почти любое действие использует несколько областей одновременно.", "Бөлүктөрдүн функциялары бири-бири менен байланышкан: дээрлик ар бир аракетте бир нече аймак бир убакта иштейт.")}</div>
    </LabLayout>
  );
}

function BrainModel({ parts, sel, onSel }: { parts: PartInfo[]; sel: string | null; onSel: (id: string | null) => void }) {
  const { seg } = useQ();
  const w = Math.max(16, Math.round(32 * seg));
  const L = (id: string) => parts.find((x) => x.id === id)?.title;
  const p = { sel, onSel };
  // Передняя часть — по оси +x. Два полушария: z = ±0,42.
  const lobes: [string, string, [number, number, number], [number, number, number]][] = [
    ["frontal", "#4C7BE0", [0.65, 0.2, 0], [0.8, 0.75, 0.55]],
    ["parietal", "#E8B931", [-0.2, 0.6, 0], [0.75, 0.5, 0.55]],
    ["occipital", "#3FB57A", [-1.0, 0.1, 0], [0.55, 0.55, 0.55]],
    ["temporal", "#E5834D", [0.15, -0.25, 0], [0.85, 0.38, 0.55]],
  ];
  return (
    <group position={[0, 0.1, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * 0.45]}>
          {lobes.map(([id, c, pos, sc]) => (
            <Part key={id} id={id} color={c} position={pos} scale={sc} label={side === 1 ? L(id) : undefined} {...p}><sphereGeometry args={[1, w, w]} /></Part>
          ))}
        </group>
      ))}
      <Part id="cerebellum" color="#9B6BE0" position={[-0.85, -0.6, 0]} scale={[0.55, 0.38, 0.85]} label={L("cerebellum")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="stem" color="#8892A6" position={[-0.25, -0.95, 0]} rotation={[0, 0, 0.35]} label={L("stem")} {...p}><capsuleGeometry args={[0.2, 0.9, 6, 14]} /></Part>
    </group>
  );
}
