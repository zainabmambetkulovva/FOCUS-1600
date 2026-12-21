"use client";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { hasWebGL, looksWeak, useQualitySetting } from "@/lib/lab/quality";
import { Notice } from "@/components/ort/common";
import { QualityCtx, tr, useL } from "./kit";

/**
 * Общая 3D-сцена: рисует кадр только при движении (frameloop=demand), если сцена не анимирована;
 * снижает качество при низком FPS; управление жестами: один палец — вращение, два — масштаб.
 */
export function Stage({ children, camera = [3.2, 2.4, 4.2], animated = false, minDistance = 2, maxDistance = 12, target = [0, 0, 0], height = "46dvh", lights = true }: { children: ReactNode; camera?: [number, number, number]; animated?: boolean; minDistance?: number; maxDistance?: number; target?: [number, number, number]; height?: string; lights?: boolean }) {
  const [setting] = useQualitySetting();
  const [auto, setAuto] = useState<"high" | "low">("high");
  const [ok, setOk] = useState<boolean | null>(null);
  const { lang } = useL();
  useEffect(() => {
    setOk(hasWebGL());
    if (looksWeak()) setAuto("low");
  }, []);
  const level: "high" | "low" = setting === "high" ? "high" : setting === "low" ? "low" : auto;
  const ctx = useMemo(() => ({ level, seg: level === "low" ? 0.5 : 1 }), [level]);

  if (setting === "off") return <Notice>{tr(lang, "3D выключен в настройках качества. Ниже — описание и расчёты.", "3D сапат жөндөөлөрүндө өчүрүлгөн. Төмөндө сүрөттөмө жана эсептөөлөр.")}</Notice>;
  if (ok === false) return <Notice tone="warn">{tr(lang, "Это устройство не поддерживает WebGL, поэтому 3D недоступен. Описание и расчёты ниже работают.", "Бул түзмөк WebGL колдобойт, ошондуктан 3D жеткиликсиз. Сүрөттөмө жана эсептөөлөр төмөндө иштейт.")}</Notice>;
  if (ok === null) return <div className="rounded-[22px] bg-card hairline" style={{ height }} />;

  return (
    <QualityCtx.Provider value={ctx}>
      <div className="rounded-[22px] overflow-hidden hairline bg-[#0B0D14] relative" style={{ height, touchAction: "none" }}>
        <Canvas
          frameloop={animated ? "always" : "demand"}
          dpr={level === "low" ? 1 : [1, 1.75]}
          gl={{ antialias: level !== "low", powerPreference: level === "low" ? "low-power" : "high-performance" }}
          camera={{ position: camera, fov: 45, near: 0.1, far: 200 }}
        >
          <PerformanceMonitor onDecline={() => setAuto("low")} />
          {lights ? (
            <>
              <ambientLight intensity={0.7} />
              <directionalLight position={[4, 6, 5]} intensity={1.6} />
              <directionalLight position={[-4, -2, -3]} intensity={0.4} />
            </>
          ) : (
            <ambientLight intensity={0.12} />
          )}
          <Suspense fallback={null}>{children}</Suspense>
          <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.12} minDistance={minDistance} maxDistance={maxDistance} target={target} />
        </Canvas>
        <div className="absolute bottom-2 left-3 text-[11px] text-white/50 pointer-events-none select-none">{tr(lang, "Вращайте пальцем, масштаб — двумя пальцами", "Бир манжа менен буруңуз, эки манжа менен чоңойтуңуз")}</div>
        {level === "low" && <div className="absolute top-2 right-3 text-[11px] text-white/50 pointer-events-none">{tr(lang, "экономный режим", "үнөмдүү режим")}</div>}
      </div>
    </QualityCtx.Provider>
  );
}

/** Раскладка сцены: на ноутбуке модель слева, панель справа; на телефоне — друг под другом. */
export function LabLayout({ title, desc, stage, children }: { title: string; desc?: string; stage: ReactNode; children: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-4 items-start">
      <div className="grid gap-2 lg:sticky lg:top-4">
        {stage}
      </div>
      <div className="grid gap-4">
        <div>
          <h2 className="text-[20px] font-bold leading-tight">{title}</h2>
          {desc && <p className="text-[14px] text-muted mt-1">{desc}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
