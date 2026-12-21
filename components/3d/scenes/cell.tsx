"use client";
import { useMemo, useState } from "react";
import { Edges } from "@react-three/drei";
import { Part } from "../Part";
import { LabLayout, Stage } from "../Stage";
import { Chips, PartList, useL, useQ, type PartInfo } from "../kit";

type Kind = "animal" | "plant";

export default function CellScene() {
  const { t } = useL();
  const [kind, setKind] = useState<Kind>("animal");
  const [sel, setSel] = useState<string | null>("mito");
  const common: PartInfo[] = [
    { id: "membrane", title: t("Клеточная мембрана", "Клетка мембранасы"), color: "#9AD0F5", text: t("Тонкая оболочка из липидов и белков. Отделяет клетку от среды и регулирует, какие вещества входят и выходят.", "Липиддерден жана белоктордон турган ичке челден. Клетканы чөйрөдөн бөлүп, кандай заттар кирип-чыгарын жөнгө салат.") },
    { id: "nucleus", title: t("Ядро", "Ядро"), color: "#8B5CF6", text: t("Хранит ДНК — наследственную информацию — и управляет жизнью клетки. Окружено ядерной оболочкой с порами.", "ДНКны — тукум куучулук маалыматты — сактайт жана клетканын жашоосун башкарат. Тешикчелери бар ядро челдери менен курчалган.") },
    { id: "nucleolus", title: t("Ядрышко", "Ядрочо"), color: "#5B3FBF", text: t("Внутри ядра: здесь образуются части рибосом.", "Ядронун ичинде: бул жерде рибосомалардын бөлүктөрү пайда болот.") },
    { id: "mito", title: t("Митохондрия", "Митохондрия"), color: "#F59E0B", text: t("«Энергетическая станция»: в ней органические вещества окисляются, и энергия запасается в молекулах АТФ. Есть собственная кольцевая ДНК.", "«Энергия станциясы»: анда органикалык заттар кычкылданып, энергия АТФ молекулаларында топтолот. Өзүнүн шакек түрүндөгү ДНКсы бар.") },
    { id: "er", title: t("Эндоплазматическая сеть", "Эндоплазмалык тор"), color: "#34D399", text: t("Система каналов. Шероховатая (с рибосомами) участвует в синтезе белков, гладкая — липидов и углеводов.", "Каналдар системасы. Бүдүр (рибосомалуу) белок синтезине, жылмакай — липид жана углевод синтезине катышат.") },
    { id: "golgi", title: t("Аппарат Гольджи", "Гольджи аппараты"), color: "#F472B6", text: t("Стопка плоских мешочков: накапливает, дорабатывает и упаковывает вещества для выведения из клетки.", "Жалпак капчыктардын топтому: заттарды топтойт, иштетет жана клеткадан чыгаруу үчүн таңуулайт.") },
    { id: "ribosome", title: t("Рибосомы", "Рибосомалар"), color: "#E5E7EB", text: t("Мельчайшие частицы, на которых собирается белок. Не имеют мембраны.", "Белок түзүлүүчү эң майда бөлүкчөлөр. Мембранасы жок.") },
  ];
  const animal: PartInfo[] = [
    { id: "lyso", title: t("Лизосомы", "Лизосомалар"), color: "#EF4444", text: t("Пузырьки с ферментами, расщепляющими отработавшие части клетки и поступившие вещества.", "Клетканын иштен чыккан бөлүктөрүн жана кирген заттарды ажырататуучу ферменттери бар көбүкчөлөр.") },
  ];
  const plant: PartInfo[] = [
    { id: "wall", title: t("Клеточная стенка", "Клетка дубалы"), color: "#6EBF4F", text: t("Прочная оболочка из целлюлозы снаружи мембраны; у животных клеток её нет. Придаёт форму и защищает.", "Мембрананын сыртындагы целлюлозадан турган бышык челден; жаныбар клеткаларында жок. Формасын берип, коргойт.") },
    { id: "chloro", title: t("Хлоропласты", "Хлоропласттар"), color: "#22C55E", text: t("Содержат хлорофилл; в них идёт фотосинтез: из углекислого газа и воды на свету образуются органические вещества и кислород.", "Хлорофилли бар; аларда фотосинтез жүрөт: жарыкта көмүр кычкыл газынан жана суудан органикалык заттар менен кычкылтек пайда болот.") },
    { id: "vacuole", title: t("Центральная вакуоль", "Борбордук вакуоль"), color: "#7DD3FC", text: t("Большая полость с клеточным соком; поддерживает тургор (упругость) клетки и запасает вещества.", "Клетка ширеси менен толгон чоң көңдөй; клетканын тургорун (катуулугун) сактап, заттарды топтойт.") },
  ];
  const parts = kind === "animal" ? [...common, ...animal] : [...common.filter((x) => x.id !== "membrane"), { ...common[0], text: common[0].text + " " + t("У растительной клетки она находится под клеточной стенкой.", "Өсүмдүк клеткасында ал клетка дубалынын астында жайгашкан.") }, ...plant];
  const safeSel = parts.some((x) => x.id === sel) ? sel : null;
  return (
    <LabLayout
      title={t("Клетка: животная и растительная", "Клетка: жаныбар жана өсүмдүк")}
      desc={t("Схематичная модель: размеры и расположение органоидов условны. Коснитесь органоида — получите подпись и описание функции.", "Схемалык модель: органоиддердин өлчөмү жана жайгашуусу шарттуу. Органоидге тийиңиз — жазуу жана функциясынын сүрөттөмөсү чыгат.")}
      stage={<Stage animated={false} camera={[0, 1.2, 6.2]} minDistance={2.5} maxDistance={10}><CellModel kind={kind} sel={safeSel} onSel={setSel} parts={parts} /></Stage>}
    >
      <Chips value={kind} onChange={(k) => { setKind(k); setSel(null); }} options={[{ value: "animal", label: t("Животная", "Жаныбар") }, { value: "plant", label: t("Растительная", "Өсүмдүк") }]} />
      <PartList parts={parts} selected={safeSel} onSelect={setSel} />
      <div className="text-[13px] text-muted leading-snug">{t("Отличия растительной клетки: клеточная стенка, хлоропласты, крупная центральная вакуоль.", "Өсүмдүк клеткасынын айырмачылыгы: клетка дубалы, хлоропласттар, чоң борбордук вакуоль.")}</div>
    </LabLayout>
  );
}

function CellModel({ kind, sel, onSel, parts }: { kind: Kind; sel: string | null; onSel: (id: string | null) => void; parts: PartInfo[] }) {
  const { seg } = useQ();
  const w = Math.max(16, Math.round(40 * seg));
  const L = (id: string) => parts.find((x) => x.id === id)?.title;
  const p = { sel, onSel };
  const plant = kind === "plant";
  const rib = useMemo(() => {
    // рибосомы: точки у ядра, детерминированно
    const n = Math.round(70 * seg);
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const R = 0.78 + ((i * 37) % 10) * 0.012;
      a.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
    }
    return a;
  }, [seg]);
  const nPos: [number, number, number] = plant ? [-0.9, 0.5, 0.2] : [0.1, 0.1, 0];
  const at = (x: number, y: number, z: number): [number, number, number] => [x + nPos[0], y + nPos[1], z + nPos[2]];
  const mito: [number, [number, number, number], [number, number, number]][] = plant
    ? [[0, [0.9, -1.0, 0.8], [0.4, 0, 1]], [1, [-1.3, -0.9, 0.5], [0, 0.6, 0.3]], [2, [1.3, 0.8, -0.4], [1, 0.3, 0]]]
    : [[0, [-1.0, -0.7, 0.4], [0.3, 0, 1.1]], [1, [1.0, -0.8, -0.3], [0.5, 0.4, 0.2]], [2, [0.2, 1.1, 0.5], [0, 0.6, 1.5]], [3, [-0.9, 0.9, -0.5], [1, 0.2, 0.6]]];
  return (
    <group>
      {!plant && (
        <Part id="membrane" color="#9AD0F5" shell opacity={0.16} {...p}><sphereGeometry args={[2, w, w]} /></Part>
      )}
      {plant && (
        <>
          <Part id="wall" color="#6EBF4F" opacity={0.18} shell {...p}><boxGeometry args={[4.2, 3.2, 3.2]} /></Part>
          <mesh><boxGeometry args={[4.2, 3.2, 3.2]} /><meshBasicMaterial transparent opacity={0} /><Edges color="#6EBF4F" /></mesh>
          <Part id="membrane" color="#9AD0F5" shell opacity={0.1} {...p}><boxGeometry args={[4, 3, 3]} /></Part>
          <Part id="vacuole" color="#7DD3FC" opacity={0.45} position={[0.6, -0.1, 0]} scale={[1.45, 1.05, 1]} label={L("vacuole")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
        </>
      )}
      <Part id="nucleus" color="#8B5CF6" opacity={0.75} position={nPos} scale={plant ? 0.55 : 0.7} label={L("nucleus")} {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <Part id="nucleolus" color="#5B3FBF" position={at(0.12, 0.05, 0.1)} scale={plant ? 0.2 : 0.25} label={L("nucleolus")} {...p}><sphereGeometry args={[1, 16, 16]} /></Part>
      {/* эндоплазматическая сеть: три витка вокруг ядра */}
      {[0, 1, 2].map((i) => (
        <Part key={i} id="er" color="#34D399" position={nPos} rotation={[Math.PI / 2 + i * 0.35, i * 0.5, 0]} scale={[1, 1, 0.45]} label={i === 0 ? L("er") : undefined} {...p}>
          <torusGeometry args={[(plant ? 0.75 : 0.98) + i * 0.1, 0.05, 10, w]} />
        </Part>
      ))}
      {/* аппарат Гольджи: стопка из 4 «мешочков» */}
      {[0, 1, 2, 3].map((i) => (
        <Part key={i} id="golgi" color="#F472B6" position={plant ? [-1.4, -0.3 + i * 0.13, 0.6] : [-1.15, -0.15 + i * 0.13 + 0.1, 0.55]} rotation={[0, 0, 0.35]} scale={[1, 0.28, 0.6]} label={i === 3 ? L("golgi") : undefined} {...p}>
          <sphereGeometry args={[0.38 - i * 0.02, 20, 12]} />
        </Part>
      ))}
      {mito.map(([i, pos, rot]) => (
        <Part key={i} id="mito" color="#F59E0B" position={pos} rotation={rot} label={i === 0 ? L("mito") : undefined} {...p}>
          <capsuleGeometry args={[0.16, 0.42, 6, Math.max(8, Math.round(14 * seg))]} />
        </Part>
      ))}
      {!plant && [[0.95, 0.25, 0.7], [-0.4, -1.2, 0.2], [1.2, -0.1, -0.8]].map((pos, i) => (
        <Part key={i} id="lyso" color="#EF4444" position={pos as [number, number, number]} scale={0.16} label={i === 0 ? L("lyso") : undefined} {...p}><sphereGeometry args={[1, 14, 14]} /></Part>
      ))}
      {plant && [[1.6, -0.9, 0.9], [-0.2, 1.1, 0.9], [1.7, 0.9, -0.5], [-1.5, -0.8, -0.7], [-0.3, -1.1, -0.9]].map((pos, i) => (
        <Part key={i} id="chloro" color="#22C55E" position={pos as [number, number, number]} scale={[0.34, 0.16, 0.2]} rotation={[0, i, 0.4]} label={i === 0 ? L("chloro") : undefined} {...p}><sphereGeometry args={[1, 16, 12]} /></Part>
      ))}
      <points position={nPos}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[rib, 3]} /></bufferGeometry>
        <pointsMaterial color={sel === "ribosome" ? "#ffffff" : "#CBD5E1"} size={sel === "ribosome" ? 0.1 : 0.05} sizeAttenuation />
      </points>
    </group>
  );
}
