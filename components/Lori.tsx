"use client";
import { useId } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

/**
 * Лори — питомец приложения. Тело и руки — слои оригинальной картинки (public/lori), лицо рисуется
 * поверх в SVG по координатам оригинала (1024×1536), поэтому меняются эмоции, а сам Лори остаётся прежним.
 */
export type LoriMood = "happy" | "wave" | "cheer" | "proud" | "think" | "sad" | "sleep" | "talk" | "listen" | "love" | "wow" | "wink";

const NAVY = "#04123f";
const BROW = "#0b3f92";
type Arms = "down" | "wave" | "both";
const ARMS: Record<LoriMood, Arms> = { happy: "wave", wave: "wave", wink: "wave", think: "wave", talk: "wave", cheer: "both", love: "both", wow: "both", proud: "down", sad: "down", sleep: "down", listen: "down" };

export function Lori({ mood = "happy", size = 120, className, float = true, bodyOnly = false }: { mood?: LoriMood; size?: number; className?: string; float?: boolean; bodyOnly?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const white = `lw${uid}`;
  const pupil = `lp${uid}`;
  const clip = `lc${uid}`;
  const arms = ARMS[mood];
  const moving = float && (mood === "wave" || mood === "wink" || mood === "talk" || arms === "both");
  const line = { stroke: NAVY, strokeWidth: 23, strokeLinecap: "round" as const, fill: "none" };

  const armWave = <image href="/lori/lori-arm-wave.webp" x="150" y="730" width="380" height="270" className={cn(moving && "lori-arm")} />;
  const armDown = <image href="/lori/lori-arm-down.webp" x="550" y="890" width="230" height="370" />;
  const mirror = "translate(1068 0) scale(-1 1)";

  const mouth =
    mood === "sad" ? <path d="M425 672 Q540 585 655 678" {...line} />
    : mood === "talk" ? (
      <ellipse cx="545" cy="655" rx="58" ry="28" fill={NAVY}>
        <animate attributeName="ry" values="14;42;18;36;14" dur="0.7s" repeatCount="indefinite" />
      </ellipse>
    )
    : mood === "wow" ? <ellipse cx="545" cy="678" rx="40" ry="50" fill={NAVY} />
    : mood === "cheer" || mood === "love" ? (
      <>
        <path d="M378 602 Q540 668 698 618 Q668 752 545 752 Q420 748 378 602z" fill={NAVY} stroke={NAVY} strokeWidth="14" strokeLinejoin="round" />
        <path d="M455 715 Q545 665 632 712 Q600 746 545 746 Q490 744 455 715z" fill="#ff6f91" />
      </>
    )
    : mood === "listen" || mood === "sleep" ? <path d="M465 645 Q545 690 625 648" {...line} />
    : <path d="M368 584 C420 640 480 662 550 662 C610 662 660 640 695 616" {...line} />;

  const brow = { stroke: BROW, strokeWidth: 25, strokeLinecap: "round" as const, fill: "none" };
  const brows =
    mood === "sad" ? <path d="M415 385 Q455 350 497 340M596 356 Q645 365 684 402" {...brow} />
    : mood === "wow" ? <path d="M414 345 Q448 318 492 332M602 348 Q648 326 684 366" {...brow} />
    : mood === "think" ? <path d="M416 372 Q455 362 492 372M602 352 Q648 326 684 366" {...brow} />
    : <path d="M416 366 Q448 342 490 358M604 376 Q650 358 679 395" {...brow} />;

  const [dx, dy] = mood === "think" ? [14, -20] : [0, 0];
  const eyeL = (
    <>
      <circle cx="445" cy="489" r="94" fill={`url(#${white})`} />
      <circle cx={452 + dx} cy={490 + dy} r="71" fill={`url(#${pupil})`} />
      <circle cx={424 + dx} cy={459 + dy} r="12.5" fill="#fff" />
    </>
  );
  const eyeR = (
    <>
      <ellipse cx="627" cy="514" rx="92.5" ry="95" fill={`url(#${white})`} />
      <circle cx={622 + dx} cy={515 + dy} r="71" fill={`url(#${pupil})`} />
      <circle cx={590 + dx} cy={485 + dy} r="11.5" fill="#fff" />
    </>
  );
  const heart = "M0 78 C-95 12 -88 -72 -36 -72 C-12 -72 0 -48 0 -48 C0 -48 12 -72 36 -72 C88 -72 95 12 0 78z";
  const eyes =
    mood === "sleep" ? <path d="M365 492 Q445 560 522 498M550 518 Q627 588 706 522" {...line} />
    : mood === "cheer" || mood === "proud" ? <path d="M362 528 Q445 408 524 530M548 552 Q627 432 708 554" {...line} strokeWidth={27} />
    : mood === "love" ? (
      <g fill="#ff4f7b">
        <path d={heart} transform="translate(442 492)" />
        <path d={heart} transform="translate(630 514)" />
      </g>
    )
    : mood === "wink" ? <>{eyeL}<path d="M548 528 Q627 590 708 532" {...line} /></>
    : <g className={cn(float && "lori-blink")}>{eyeL}{eyeR}</g>;

  const svg = (
    <svg width={size} height={bodyOnly ? (size * 850) / 810 : size * 1.5} viewBox={bodyOnly ? "145 18 810 850" : "0 0 1024 1536"} role="img" aria-label={`Лори: ${MOOD_LABEL[mood]}`} className={className} style={{ overflow: bodyOnly ? "hidden" : "visible" }}>
      <defs>
        <radialGradient id={white}>
          <stop offset=".75" stopColor="#fff" />
          <stop offset="1" stopColor="#dbe6f8" />
        </radialGradient>
        <radialGradient id={pupil}>
          <stop offset=".55" stopColor="#020a22" />
          <stop offset="1" stopColor="#0c2f7a" />
        </radialGradient>
        {/* только голова: низ мягко скруглён, без среза шеи */}
        <clipPath id={clip}>
          <path d="M0 0H1024V600H975C960 760 760 862 552 862C340 862 140 760 125 600H0Z" />
        </clipPath>
      </defs>
      {!bodyOnly && (
        <>
          <ellipse cx="558" cy="1476" rx="270" ry="24" fill="#1d1a7a" opacity=".16" />
          {arms === "down" ? <g transform={mirror}>{armDown}</g> : armWave}
          {arms === "both" ? <g transform={mirror}>{armWave}</g> : armDown}
        </>
      )}
      <image href="/lori/lori-body.webp" x="0" y="0" width="1024" height="1536" clipPath={bodyOnly ? `url(#${clip})` : undefined} />
      {eyes}
      {brows}
      {mouth}
      {mood === "sad" && <path d="M770 560 q36 58 0 84 q-36 -26 0 -84z" fill="#d6f6ff" stroke="#1578ff" strokeWidth="4" />}
      {mood === "think" && <text x="800" y="180" fontSize="180" fontWeight="800" fill="#fff" stroke="#1760e8" strokeWidth="6">?</text>}
      {mood === "sleep" && <text x="800" y="170" fontSize="150" fontWeight="800" fill="#fff" stroke="#1760e8" strokeWidth="6">z</text>}
    </svg>
  );

  if (!float) return svg;
  return (
    <motion.div className="inline-block" animate={mood === "cheer" || mood === "wow" ? { y: [0, -14, 0] } : mood === "sleep" ? { y: [0, 2, 0] } : { y: [0, -5, 0] }} transition={{ duration: mood === "cheer" ? 0.7 : 3.2, repeat: Infinity, ease: "easeInOut" }}>
      {svg}
    </motion.div>
  );
}

const MOOD_LABEL: Record<LoriMood, string> = {
  happy: "улыбается",
  wave: "машет рукой",
  cheer: "радуется",
  proud: "гордится",
  think: "думает",
  sad: "поддерживает",
  sleep: "спит",
  love: "в восторге",
  wow: "удивляется",
  wink: "подмигивает",
  talk: "говорит",
  listen: "слушает",
};

/** Настроение по настоящему результату, в процентах правильных ответов (0–100). */
export function moodForScore(pct: number): LoriMood {
  if (pct >= 80) return "cheer";
  if (pct >= 50) return "proud";
  return "sad";
}
