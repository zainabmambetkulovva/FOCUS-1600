"use client";
import { useEffect, useState } from "react";

/** Качество 3D: «авто» выбирается по устройству и может снизиться, если FPS низкий. «Без 3D» показывает только описание. */
export type QualitySetting = "auto" | "high" | "low" | "off";
const KEY = "focus1600.3d";

export function readSetting(): QualitySetting {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "auto" || v === "high" || v === "low" || v === "off") return v;
  } catch {
    /* ignore */
  }
  return "auto";
}

export function writeSetting(v: QualitySetting) {
  try {
    localStorage.setItem(KEY, v);
    window.dispatchEvent(new Event("focus1600:3d"));
  } catch {
    /* ignore */
  }
}

/** Слабое устройство: мало памяти или ядер, либо включена экономия трафика. */
export function looksWeak(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.deviceMemory !== undefined && n.deviceMemory <= 2) || (n.hardwareConcurrency !== undefined && n.hardwareConcurrency <= 3) || n.connection?.saveData === true;
}

export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function useQualitySetting(): [QualitySetting, (v: QualitySetting) => void] {
  const [s, setS] = useState<QualitySetting>("auto");
  useEffect(() => {
    setS(readSetting());
    const on = () => setS(readSetting());
    window.addEventListener("focus1600:3d", on);
    return () => window.removeEventListener("focus1600:3d", on);
  }, []);
  return [s, writeSetting];
}
