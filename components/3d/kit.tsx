"use client";
import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/components/ui";
import { useLang } from "@/components/ort/common";
import type { UiLang } from "@/lib/ort/types";

export const tr = (lang: UiLang, ru: string, ky: string) => (lang === "ky" ? ky : ru);
export const useL = () => {
  const lang = useLang();
  return { lang, t: (ru: string, ky: string) => tr(lang, ru, ky) };
};

/** Качество, выбранное для текущей сцены: seg — множитель детализации сфер. */
export const QualityCtx = createContext<{ level: "high" | "low"; seg: number }>({ level: "high", seg: 1 });
export const useQ = () => useContext(QualityCtx);

export function Slider({ label, value, min, max, step = 1, unit = "", onChange, digits }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; digits?: number }) {
  return (
    <label className="block">
      <div className="flex justify-between text-[13px] mb-1">
        <span className="text-muted">{label}</span>
        <b className="tabular-nums">
          {digits !== undefined ? value.toFixed(digits) : value}
          {unit && ` ${unit}`}
        </b>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full h-8 accent-[#5B52FF]" />
    </label>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} className={cn("h-9 px-3 rounded-full text-[13px] font-semibold hairline", value === o.value ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Readout({ items }: { items: { k: string; v: ReactNode; hint?: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map((i) => (
        <div key={i.k} className="rounded-2xl bg-card-2 px-3 py-2 min-w-0">
          <div className="text-[11px] text-muted uppercase tracking-[0.05em] truncate">{i.k}</div>
          <div className="text-[17px] font-bold tabular-nums break-words">{i.v}</div>
          {i.hint && <div className="text-[11px] text-faint">{i.hint}</div>}
        </div>
      ))}
    </div>
  );
}

export interface PartInfo {
  id: string;
  title: string;
  text: string;
  color?: string;
}

/** Список элементов модели: подпись в 3D и текстовая замена без 3D. */
export function PartList({ parts, selected, onSelect }: { parts: PartInfo[]; selected: string | null; onSelect: (id: string | null) => void }) {
  const sel = parts.find((p) => p.id === selected);
  return (
    <div className="grid gap-2">
      <div className="flex gap-1.5 flex-wrap">
        {parts.map((p) => (
          <button key={p.id} type="button" onClick={() => onSelect(selected === p.id ? null : p.id)} className={cn("h-8 px-3 rounded-full text-[12px] font-semibold hairline inline-flex items-center gap-1.5", selected === p.id ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
            {p.color && <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />}
            {p.title}
          </button>
        ))}
      </div>
      {sel && (
        <div className="rounded-2xl bg-card-2 p-3 text-[14px] leading-snug">
          <div className="font-bold mb-0.5">{sel.title}</div>
          {sel.text}
        </div>
      )}
    </div>
  );
}
