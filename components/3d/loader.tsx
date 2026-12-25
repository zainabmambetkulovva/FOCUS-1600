"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";

const Loading = () => <div className="h-[46dvh] rounded-[26px] bg-card hairline animate-pulse" />;
const lazy = (load: () => Promise<{ default: ComponentType }>) => dynamic(load, { ssr: false, loading: Loading });

/** Каждая сцена — отдельный чанк: загружается только при открытии. */
export const SCENE_COMPONENTS: Record<string, ComponentType> = {
  triangle: lazy(() => import("./scenes/triangle")),
  solids: lazy(() => import("./scenes/solids")),
  heart: lazy(() => import("./scenes/heart")),
  cell: lazy(() => import("./scenes/cell")),
  paramecium: lazy(() => import("./scenes/paramecium")),
  brain: lazy(() => import("./scenes/brain")),
  earth: lazy(() => import("./scenes/earth")),
  seasons: lazy(() => import("./scenes/seasons")),
  atom: lazy(() => import("./scenes/atom")),
  molecule: lazy(() => import("./scenes/molecule")),
  pendulum: lazy(() => import("./scenes/pendulum")),
};
