"use client";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Part } from "../Part";
import { LabLayout, Stage } from "../Stage";
import { PartList, Readout, useL, useQ, type PartInfo } from "../kit";

export default function ParameciumScene() {
  const { t } = useL();
  const [sel, setSel] = useState<string | null>("macro");
  const [move, setMove] = useState(true);
  const parts: PartInfo[] = [
    { id: "body", title: t("Пелликула (покров)", "Пелликула (капкак)"), color: "#BFD7EA", text: t("Упругая оболочка клетки: сохраняет форму тела, похожего на подошву туфли. Инфузория — одноклеточный организм.", "Клетканын ийкемдүү челдери: туфлинин таманына окшош дене формасын сактайт. Инфузория — бир клеткалуу организм.") },
    { id: "cilia", title: t("Реснички", "Кирпикчелер"), color: "#E2E8F0", text: t("Тысячи коротких выростов. Их согласованное биение движет инфузорию вперёд (примерно до 2 мм/с) и гонит пищу к клеточному рту.", "Миңдеген кыска өсүндүлөр. Алардын шайкеш кыймылы инфузорияны алга жылдырат (болжол менен 2 мм/сге чейин) жана тамакты клетка оозуна айдайт.") },
    { id: "oral", title: t("Клеточный рот и глотка", "Клетка оозу жана кекиртек"), color: "#6B7280", text: t("Углубление на боку тела (околоротовая борозда): сюда ресничками загоняются бактерии. На дне образуются пищеварительные вакуоли.", "Дененин капталындагы чуңкур (ооз айланасындагы жиптей): бул жерге кирпикчелер бактерияларды айдайт. Түбүндө ашказан сиңирүү вакуолдору пайда болот.") },
    { id: "macro", title: t("Большое ядро (макронуклеус)", "Чоң ядро (макронуклеус)"), color: "#5B52FF", text: t("Управляет обычной жизнедеятельностью клетки: обменом веществ, ростом.", "Клетканын кадимки жашоосун башкарат: зат алмашуу, өсүү.") },
    { id: "micro", title: t("Малое ядро (микронуклеус)", "Кичи ядро (микронуклеус)"), color: "#C4B5FD", text: t("Участвует в половом процессе (конъюгации), при котором две инфузории обмениваются наследственным материалом.", "Жыныстык процесске (конъюгацияга) катышат: эки инфузория тукум куучулук материалы менен алмашат.") },
    { id: "cv", title: t("Сократительные вакуоли", "Жыйрылуучу вакуолдор"), color: "#38BDF8", text: t("Две вакуоли с каналами: периодически сокращаются и выводят из клетки лишнюю воду и растворённые вещества (осморегуляция).", "Каналдары бар эки вакуоль: мезгил-мезгили менен жыйрылып, клеткадан ашыкча сууну жана эриген заттарды чыгарат (осморегуляция).") },
    { id: "food", title: t("Пищеварительные вакуоли", "Сиңирүү вакуолдору"), color: "#F59E0B", text: t("Пузырьки с захваченной пищей (бактериями): внутри неё переваривается ферментами. Непереваренное выбрасывается через порошицу.", "Кармалган тамакты (бактерияларды) камтыган көбүкчөлөр: ичинде ферменттер менен сиңирилет. Сиңбегени порошица аркылуу чыгарылат.") },
  ];
  return (
    <LabLayout
      title={t("Инфузория-туфелька", "Инфузория-туфелька")}
      desc={t("Схематичная модель (Paramecium caudatum): размеры органоидов условны. Длина настоящей клетки — около 0,15–0,3 мм.", "Схемалык модель (Paramecium caudatum): органоиддердин өлчөмү шарттуу. Чыныгы клетканын узундугу — болжол менен 0,15–0,3 мм.")}
      stage={<Stage animated camera={[0, 2.2, 5.6]} minDistance={2.5} maxDistance={9}><ParaModel sel={sel} onSel={setSel} move={move} parts={parts} /></Stage>}
    >
      <PartList parts={parts} selected={sel} onSelect={setSel} />
      <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={move} onChange={(e) => setMove(e.target.checked)} />{t("Движение ресничек", "Кирпикчелердин кыймылы")}</label>
      <Readout items={[{ k: t("Тип", "Түрү"), v: t("Одноклеточное", "Бир клеткалуу") }, { k: t("Питание", "Тамактануу"), v: t("Бактерии", "Бактериялар") }]} />
    </LabLayout>
  );
}

function ParaModel({ sel, onSel, move, parts }: { sel: string | null; onSel: (id: string | null) => void; move: boolean; parts: PartInfo[] }) {
  const { seg } = useQ();
  const body = useRef<THREE.Group>(null);
  const cilia = useRef<THREE.InstancedMesh>(null);
  const cv1 = useRef<THREE.Group>(null);
  const cv2 = useRef<THREE.Group>(null);
  const L = (id: string) => parts.find((x) => x.id === id)?.title;
  const A = 2.0, B = 0.72; // полуоси тела (длина, толщина)
  // реснички: точки на поверхности эллипсоида (спираль Фибоначчи)
  const base = useMemo(() => {
    const n = Math.round(220 * seg);
    return Array.from({ length: n }, (_, i) => {
      const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const dir = new THREE.Vector3(y * A, Math.cos(th) * r * B, Math.sin(th) * r * B);
      const nrm = new THREE.Vector3(y / A, (Math.cos(th) * r) / B, (Math.sin(th) * r) / B).normalize();
      return { pos: dir, nrm, phase: y * 6 };
    });
  }, [seg]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current && move) body.current.rotation.x = t * 0.5;
    if (cilia.current) {
      base.forEach((c, i) => {
        const sway = move ? Math.sin(t * 9 - c.phase) * 0.55 : 0;
        dummy.position.copy(c.pos).addScaledVector(c.nrm, 0.07);
        dummy.quaternion.setFromUnitVectors(up, c.nrm);
        dummy.rotateZ(sway * 0.5);
        dummy.updateMatrix();
        cilia.current!.setMatrixAt(i, dummy.matrix);
      });
      cilia.current.instanceMatrix.needsUpdate = true;
    }
    const pulse = (ph: number) => 0.55 + 0.45 * Math.abs(Math.sin(t * 0.9 + ph));
    cv1.current?.scale.setScalar(0.2 * pulse(0));
    cv2.current?.scale.setScalar(0.2 * pulse(1.6));
  });
  const w = Math.max(20, Math.round(40 * seg));
  const p = { sel, onSel };
  return (
    <group ref={body} rotation={[0, 0, 0.1]}>
      <Part id="body" color="#BFD7EA" opacity={0.4} scale={[A, B, B]} shell {...p}><sphereGeometry args={[1, w, w]} /></Part>
      <instancedMesh ref={cilia} args={[undefined, undefined, base.length]} onClick={(e) => { e.stopPropagation(); onSel(sel === "cilia" ? null : "cilia"); }}>
        <cylinderGeometry args={[0.012, 0.012, 0.15, 4]} />
        <meshStandardMaterial color={sel === "cilia" ? "#ffffff" : "#CBD5E1"} emissive="#ffffff" emissiveIntensity={sel === "cilia" ? 0.6 : 0.08} />
      </instancedMesh>
      <Part id="macro" color="#5B52FF" opacity={0.9} position={[0.05, 0, 0]} scale={[0.5, 0.3, 0.3]} label={L("macro")} {...p}><sphereGeometry args={[1, 24, 24]} /></Part>
      <Part id="micro" color="#C4B5FD" position={[0.3, 0.2, 0.12]} scale={0.1} label={L("micro")} {...p}><sphereGeometry args={[1, 16, 16]} /></Part>
      <Part id="oral" color="#4B5563" position={[0.1, 0.0, 0.62]} rotation={[0, 0, -0.18]} label={L("oral")} {...p}><capsuleGeometry args={[0.07, 1.0, 6, 12]} /></Part>
      <group ref={cv1} position={[1.25, 0.05, 0]}><Part id="cv" color="#38BDF8" opacity={0.85} {...p} label={L("cv")}><sphereGeometry args={[1, 18, 18]} /></Part></group>
      <group ref={cv2} position={[-1.3, 0.0, 0]}><Part id="cv" color="#38BDF8" opacity={0.85} {...p}><sphereGeometry args={[1, 18, 18]} /></Part></group>
      {[[-0.6, -0.1, 0.35], [0.7, -0.2, 0.3], [-0.3, 0.2, -0.38], [0.5, 0.1, -0.4]].map((pos, i) => (
        <Part key={i} id="food" color="#F59E0B" opacity={0.85} position={pos as [number, number, number]} scale={0.15} label={i === 0 ? L("food") : undefined} {...p}><sphereGeometry args={[1, 14, 14]} /></Part>
      ))}
    </group>
  );
}
