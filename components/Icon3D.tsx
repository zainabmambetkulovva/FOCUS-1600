"use client";
import { useId, type ComponentType } from "react";
import { Atom, BookOpen, Box, Calculator, Code2, Dna, FlaskConical, GraduationCap, Globe2, Landmark, Languages, MessageCircle, Mic, ScrollText, Sigma, Sparkles, Target, Library, Dumbbell, Pencil, type LucideProps } from "lucide-react";

/** Градиентные «объёмные» иконки вместо эмодзи. */
export type Tone = "blue" | "cyan" | "pink" | "amber" | "green" | "violet" | "red";
const TONES: Record<Tone, [string, string]> = {
  blue: ["#6d6dff", "#3b34e8"],
  cyan: ["#4fd8ff", "#1d8dff"],
  pink: ["#ff8aa8", "#f0446e"],
  amber: ["#ffd25a", "#ff9b21"],
  green: ["#4be3a8", "#12b57a"],
  violet: ["#b58cff", "#7a46f0"],
  red: ["#ff9a8a", "#f0503e"],
};

export function Icon3D({ icon: Icon, tone = "blue", size = 44, className }: { icon: ComponentType<LucideProps>; tone?: Tone; size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  const [a, b] = TONES[tone];
  return (
    <span className={className} style={{ display: "inline-flex", flex: "none", width: size, height: size, position: "relative" }} aria-hidden>
      <svg width={size} height={size} viewBox="0 0 44 44">
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
          <radialGradient id={`h${id}`} cx=".3" cy=".2" r=".7">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="44" height="44" rx="13" fill={`url(#g${id})`} />
        <rect width="44" height="44" rx="13" fill={`url(#h${id})`} />
      </svg>
      <span style={{ position: "absolute", display: "flex", alignItems: "center", justifyContent: "center", width: size, height: size, color: "#fff", filter: "drop-shadow(0 1px 1px rgba(0,0,60,.35))" }}>
        <Icon size={Math.round(size * 0.52)} strokeWidth={2.2} />
      </span>
    </span>
  );
}

type Def = { icon: ComponentType<LucideProps>; tone: Tone };
const MAP: Record<string, Def> = {
  "🎯": { icon: Target, tone: "pink" },
  "🇰🇬": { icon: Landmark, tone: "red" },
  "📐": { icon: Sigma, tone: "blue" },
  "🧬": { icon: Dna, tone: "green" },
  "⚗": { icon: FlaskConical, tone: "cyan" },
  "⚛": { icon: Atom, tone: "violet" },
  "🏛": { icon: Landmark, tone: "amber" },
  "📜": { icon: ScrollText, tone: "amber" },
  "📚": { icon: Library, tone: "blue" },
  "📘": { icon: BookOpen, tone: "blue" },
  "🇬🇧": { icon: Languages, tone: "blue" },
  "🇹🇷": { icon: Languages, tone: "red" },
  "🇨🇳": { icon: Languages, tone: "amber" },
  "💻": { icon: Code2, tone: "violet" },
  "🌍": { icon: Globe2, tone: "green" },
  "🧮": { icon: Calculator, tone: "blue" },
};
const clean = (s: string) => s.replace(/\uFE0F/g, "").trim();

/** Иконка предмета: принимает эмодзи из каталога или БД и рисует градиентную иконку. */
export function SubjectIcon({ icon, size = 44, className }: { icon?: string | null; size?: number; className?: string }) {
  const d = MAP[clean(icon ?? "")] ?? { icon: GraduationCap, tone: "blue" as Tone };
  return <Icon3D icon={d.icon} tone={d.tone} size={size} className={className} />;
}

export const NavIcons = { chat: MessageCircle, mic: Mic, pen: Pencil, box: Box, sparkle: Sparkles, dumbbell: Dumbbell };
