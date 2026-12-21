"use client";
import { useState, type ReactNode } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";

type V3 = [number, number, number];

/** Выбираемая деталь модели: по касанию подсвечивается и показывает подпись. Геометрия — дочерний элемент. */
export function Part({ id, sel, onSel, color, position, rotation, scale, opacity = 1, label, children, shell = false, emissive = 0 }: {
  id: string;
  sel: string | null;
  onSel: (id: string | null) => void;
  color: string;
  position?: V3;
  rotation?: V3;
  scale?: V3 | number;
  opacity?: number;
  label?: string;
  children: ReactNode;
  /** Прозрачная оболочка: не перехватывает касания, чтобы можно было выбрать детали внутри. */
  shell?: boolean;
  emissive?: number;
}) {
  const [hover, setHover] = useState(false);
  const on = sel === id;
  const pick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSel(on ? null : id);
  };
  return (
    <mesh
      position={position}
      rotation={rotation}
      scale={scale}
      raycast={shell ? () => null : undefined}
      onClick={shell ? undefined : pick}
      onPointerOver={shell ? undefined : (e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
      onPointerOut={shell ? undefined : () => { setHover(false); document.body.style.cursor = ""; }}
    >
      {children}
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} depthWrite={opacity >= 1} roughness={0.55} emissive={color} emissiveIntensity={on ? 0.55 : hover ? 0.3 : emissive} />
      {on && label && (
        <Html center distanceFactor={8} zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <div className="px-2 py-0.5 rounded-md bg-black/75 text-white text-[12px] font-bold whitespace-nowrap">{label}</div>
        </Html>
      )}
    </mesh>
  );
}
