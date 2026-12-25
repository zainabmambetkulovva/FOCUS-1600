"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import landTopo from "world-atlas/land-110m.json";
import { LabLayout, Stage } from "../Stage";
import { PartList, Readout, useL, useQ, type PartInfo } from "../kit";
import { cn } from "@/components/ui";

/** Реальная карта суши: Natural Earth 110m (пакет world-atlas), рисуется в текстуру на устройстве. */
export function useEarthTexture(): THREE.CanvasTexture | null {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    const W = 1024, H = 512;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    if (!g) return;
    const ocean = g.createLinearGradient(0, 0, 0, H);
    ocean.addColorStop(0, "#1B4F8F"); ocean.addColorStop(0.5, "#1E6BB8"); ocean.addColorStop(1, "#1B4F8F");
    g.fillStyle = ocean; g.fillRect(0, 0, W, H);
    const land = feature(landTopo as unknown as Topology, (landTopo as unknown as Topology).objects.land) as unknown as GeoJSON.FeatureCollection | GeoJSON.Feature;
    const feats = land.type === "FeatureCollection" ? land.features : [land];
    const X = (lon: number) => ((lon + 180) / 360) * W;
    const Y = (lat: number) => ((90 - lat) / 180) * H;
    g.fillStyle = "#3F9B5B"; g.strokeStyle = "#2D7A45"; g.lineWidth = 0.7;
    const ring = (pts: number[][]) => {
      g.beginPath();
      pts.forEach(([lon, lat], i) => (i ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat))));
      g.closePath(); g.fill(); g.stroke();
    };
    for (const ft of feats) {
      const geo = ft.geometry;
      if (geo.type === "Polygon") geo.coordinates.forEach(ring);
      else if (geo.type === "MultiPolygon") geo.coordinates.forEach((p) => p.forEach(ring));
    }
    // Антарктида и Арктика (лёд) — по широте.
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(0, Y(-78), W, H - Y(-78));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    setTex(t);
    return () => t.dispose();
  }, []);
  return tex;
}

type Layer = "crust" | "mantle" | "outer" | "inner";

export default function EarthScene() {
  const { t } = useL();
  const [cut, setCut] = useState(false);
  const [spin, setSpin] = useState(true);
  const [sel, setSel] = useState<string | null>("mantle");
  const parts: PartInfo[] = [
    { id: "crust", title: t("Земная кора", "Жер кабыгы"), color: "#3F9B5B", text: t("Твёрдая внешняя оболочка. Под океанами тоньше (около 5–10 км), под континентами толще (в среднем 30–50 км, под горами до 70 км). На модели толщина коры увеличена, чтобы её было видно.", "Катуу тышкы кабык. Океандын астында ичке (болжол менен 5–10 км), континенттердин астында калыңыраак (орточо 30–50 км, тоолордун астында 70 кмге чейин). Моделде кабыктын калыңдыгы көрүнүшү үчүн чоңойтулган.") },
    { id: "mantle", title: t("Мантия", "Мантия"), color: "#E8743B", text: t("Самая большая оболочка: около 2900 км толщиной, примерно 84% объёма Земли. Твёрдая, но очень медленно течёт; её движение смещает литосферные плиты.", "Эң чоң катмар: калыңдыгы болжол менен 2900 км, Жер көлөмүнүн жарымынан ашыгы. Катуу, бирок өтө жай агат; анын кыймылы литосфералык плиталарды жылдырат.") },
    { id: "outer", title: t("Внешнее ядро", "Тышкы өзөк"), color: "#F2B134", text: t("Жидкий слой из железа и никеля примерно от 2900 до 5100 км глубины. Движение жидкого металла создаёт магнитное поле Земли.", "Темир жана никелден турган суюк катмар, болжол менен 2900дөн 5100 км тереңдикке чейин. Суюк металлдын кыймылы Жердин магнит талаасын пайда кылат.") },
    { id: "inner", title: t("Внутреннее ядро", "Ички өзөк"), color: "#FFF1B8", text: t("Твёрдый шар из железа и никеля радиусом около 1220 км. Температура порядка 5000–6000 °C; твёрдое оно из-за огромного давления.", "Темир жана никелден турган катуу шар, радиусу болжол менен 1220 км. Температурасы 5000–6000 °C чамасында; өтө чоң басымдан катуу.") },
  ];
  return (
    <LabLayout
      title={t("Земля: глобус и строение", "Жер: глобус жана түзүлүшү")}
      desc={t("Карта материков построена по данным Natural Earth. Включите разрез и выберите слой.", "Материктердин картасы Natural Earth маалыматтары боюнча түзүлгөн. Кесилишти күйгүзүп, катмарды тандаңыз.")}
      stage={<Stage animated={spin} camera={[0, 1.4, 5.2]} minDistance={2.6} maxDistance={9}><EarthModel cut={cut} spin={spin} sel={sel as Layer | null} onSel={setSel} /></Stage>}
    >
      <div className="flex gap-3 flex-wrap text-[14px]">
        <label className="flex items-center gap-2"><input type="checkbox" checked={cut} onChange={(e) => { setCut(e.target.checked); if (e.target.checked) setSpin(false); }} />{t("Разрез", "Кесилиш")}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={spin} onChange={(e) => setSpin(e.target.checked)} />{t("Вращение", "Айлануу")}</label>
      </div>
      <PartList parts={parts} selected={sel} onSelect={setSel} />
      <Readout items={[{ k: t("Радиус Земли", "Жердин радиусу"), v: "≈ 6371 км" }, { k: t("Ядро (радиус)", "Өзөк (радиусу)"), v: "≈ 3480 км" }, { k: t("Мантия", "Мантия"), v: t("≈ 2900 км", "≈ 2900 км") }, { k: t("Внутреннее ядро", "Ички өзөк"), v: "≈ 1220 км" }]} />
      <div className={cn("text-[12px] text-faint")}>{t("Размеры слоёв даны приблизительно, по современным геофизическим оценкам.", "Катмарлардын өлчөмдөрү болжолдуу, азыркы геофизикалык баа боюнча.")}</div>
    </LabLayout>
  );
}

function EarthModel({ cut, spin, sel, onSel }: { cut: boolean; spin: boolean; sel: Layer | null; onSel: (id: string) => void }) {
  const tex = useEarthTexture();
  const { seg } = useQ();
  const g = useRef<THREE.Group>(null);
  useFrame((_, d) => {
    if (spin && g.current) g.current.rotation.y += d * 0.25;
  });
  const n = Math.round(64 * seg);
  const phiLen = cut ? Math.PI * 1.5 : Math.PI * 2;
  // Радиусы: ядро 0,546 и внутреннее ядро 0,19 от радиуса Земли (по геофизическим оценкам); толщина коры увеличена для наглядности.
  const R = 1.5;
  const rad: Record<Layer, number> = { crust: R, mantle: R * 0.93, outer: R * 0.546, inner: R * 0.19 };
  const col: Record<Layer, string> = { crust: "#3F9B5B", mantle: "#D9622B", outer: "#F2B134", inner: "#FFF1B8" };
  const order: Layer[] = ["mantle", "outer", "inner"];
  const emis = (id: Layer) => (sel === id ? 0.4 : 0);
  const click = (id: Layer) => (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    onSel(id);
  };
  const cap = (rot: number, key: string) => (
    <group key={key} rotation={[0, rot, 0]}>
      {(["crust", ...order] as Layer[]).map((l, i) => (
        <mesh key={l} onClick={click(l)}>
          <circleGeometry args={[rad[l], n, Math.PI / 2, Math.PI]} />
          <meshStandardMaterial color={col[l]} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-i} polygonOffsetUnits={-i} emissive={col[l]} emissiveIntensity={(l === "outer" || l === "inner" ? 0.25 : 0.05) + emis(l)} />
        </mesh>
      ))}
    </group>
  );
  return (
    <group ref={g} rotation={[0, (3 * Math.PI) / 4, 0.41]}>
      <mesh onClick={click("crust")}>
        <sphereGeometry args={[rad.crust, n, n / 2, 0, phiLen]} />
        <meshStandardMaterial map={tex ?? undefined} color={tex ? "#ffffff" : "#2c6fb3"} side={THREE.DoubleSide} roughness={0.8} emissive="#3F9B5B" emissiveIntensity={emis("crust")} />
      </mesh>
      {cut && (
        <>
          {order.map((l) => (
            <mesh key={l} onClick={click(l)}>
              <sphereGeometry args={[rad[l], n, n / 2, 0, phiLen]} />
              <meshStandardMaterial color={col[l]} side={THREE.DoubleSide} roughness={0.8} emissive={col[l]} emissiveIntensity={(l === "outer" || l === "inner" ? 0.25 : 0.05) + emis(l)} />
            </mesh>
          ))}
          {cap(0, "c0")}
          {cap(-Math.PI / 2, "c1")}
        </>
      )}
    </group>
  );
}
