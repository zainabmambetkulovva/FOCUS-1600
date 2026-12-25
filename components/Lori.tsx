"use client";
import { useId } from "react";
import { motion } from "framer-motion";

/**
 * Лори — питомец BILORA. Настроение меняет глаза, рот, брови и позу рук.
 * Нарисован в SVG (без внешних картинок), поэтому работает офлайн и не размывается.
 */
export type LoriMood = "happy" | "wave" | "cheer" | "proud" | "think" | "sad" | "sleep" | "talk" | "listen" | "love" | "wow" | "wink";

export function Lori({ mood = "happy", size = 120, className, float = true, bodyOnly = false }: { mood?: LoriMood; size?: number; className?: string; float?: boolean; bodyOnly?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const g = `lb${uid}`;
  const eyesClosed = mood === "sleep";
  const happyEyes = mood === "cheer" || mood === "proud";
  const love = mood === "love";
  const wow = mood === "wow";
  const wink = mood === "wink";
  const sad = mood === "sad";
  const talk = mood === "talk";

  // руки: левая (зритель слева) и правая
  const armL =
    mood === "wave" ? "M52 150c-22-4-30-24-26-44" : mood === "cheer" ? "M50 140c-22-8-30-34-22-58" : mood === "think" ? "M54 160c4 14 20 18 34 8" : "M52 150c-14 10-18 30-14 50";
  const armR = mood === "cheer" ? "M148 140c22-8 30-34 22-58" : mood === "proud" ? "M148 150c12 8 16 20 14 34" : "M148 150c10 14 14 32 12 52";

  // рот
  const mouth = sad ? (
    <path d="M78 148q22-16 44 0" stroke="#10124f" strokeWidth="5" strokeLinecap="round" fill="none" />
  ) : talk ? (
    <ellipse cx="100" cy="144" rx="12" ry="9" fill="#10124f">
      <animate attributeName="ry" values="4;11;5;10;4" dur="0.7s" repeatCount="indefinite" />
    </ellipse>
  ) : wow ? (
    <ellipse cx="100" cy="146" rx="9" ry="12" fill="#10124f" />
  ) : mood === "cheer" || love ? (
    <path d="M74 134q26 34 52 0z" fill="#10124f" />
  ) : mood === "listen" ? (
    <path d="M86 142q14 8 28 0" stroke="#10124f" strokeWidth="5" strokeLinecap="round" fill="none" />
  ) : (
    <path d="M72 136q28 22 56 0" stroke="#10124f" strokeWidth="5" strokeLinecap="round" fill="none" />
  );

  const brows = sad ? (
    <path d="M62 86q12 8 24 4M114 90q12 4 24-4" stroke="#1456c8" strokeWidth="5" strokeLinecap="round" fill="none" />
  ) : mood === "think" ? (
    <path d="M62 82q12-8 24-2M112 74q12-8 24 0" stroke="#1456c8" strokeWidth="5" strokeLinecap="round" fill="none" />
  ) : (
    <path d="M66 82q12-8 24-2M108 80q12-6 24 2" stroke="#1456c8" strokeWidth="5" strokeLinecap="round" fill="none" />
  );

  const eyes = eyesClosed ? (
    <>
      <path d="M64 108q14 10 28 0M108 108q14 10 28 0" stroke="#10124f" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ) : love ? (
    <>
      <path d="M78 118c-18-12-18-26-6-28 5 0 6 3 6 3s1-3 6-3c12 2 12 16-6 28z" fill="#ff4f7b" />
      <path d="M122 118c-18-12-18-26-6-28 5 0 6 3 6 3s1-3 6-3c12 2 12 16-6 28z" fill="#ff4f7b" />
    </>
  ) : wink ? (
    <>
      <ellipse cx="78" cy="106" rx="15" ry="16" fill="#fff" />
      <circle cx="80" cy="108" r="10" fill="#10124f" />
      <circle cx="83" cy="104" r="3" fill="#fff" />
      <path d="M108 108q14 10 28 0" stroke="#10124f" strokeWidth="5" strokeLinecap="round" fill="none" />
    </>
  ) : happyEyes ? (
    <>
      <path d="M64 112q14-20 28 0M108 112q14-20 28 0" stroke="#10124f" strokeWidth="6" strokeLinecap="round" fill="none" />
    </>
  ) : (
    <>
      <ellipse cx="78" cy="106" rx={wow ? 18 : 15} ry={wow ? 19 : 16} fill="#fff" />
      <ellipse cx="120" cy="106" rx={wow ? 18 : 15} ry={wow ? 19 : 16} fill="#fff" />
      <circle cx={mood === "think" ? 84 : 80} cy={mood === "think" ? 100 : 108} r="10" fill="#10124f" />
      <circle cx={mood === "think" ? 126 : 118} cy={mood === "think" ? 100 : 108} r="10" fill="#10124f" />
      <circle cx={mood === "think" ? 87 : 83} cy={mood === "think" ? 96 : 104} r="3" fill="#fff" />
      <circle cx={mood === "think" ? 129 : 121} cy={mood === "think" ? 96 : 104} r="3" fill="#fff" />
    </>
  );

  const body = (
    <svg width={size} height={bodyOnly ? size : size * 1.5} viewBox={bodyOnly ? "30 28 140 150" : "0 0 200 300"} role="img" aria-label={`Лори: ${MOOD_LABEL[mood]}`} className={className}>
      <defs>
        <radialGradient id={g} cx=".45" cy=".35" r=".8">
          <stop offset="0" stopColor="#9af0ff" />
          <stop offset=".55" stopColor="#2cc4ff" />
          <stop offset="1" stopColor="#1578ff" />
        </radialGradient>
      </defs>
      {!bodyOnly && (
        <>
          <ellipse cx="100" cy="288" rx="52" ry="8" fill="#1d1a7a" opacity=".18" />
          <rect x="76" y="196" width="18" height="86" rx="9" fill={`url(#${g})`} />
          <rect x="106" y="196" width="18" height="86" rx="9" fill={`url(#${g})`} />
          <ellipse cx="82" cy="284" rx="17" ry="8" fill="#1c9bff" />
          <ellipse cx="118" cy="284" rx="17" ry="8" fill="#1c9bff" />
          <path d={armR} stroke={`url(#${g})`} strokeWidth="15" strokeLinecap="round" fill="none" />
          <path d={armL} stroke={`url(#${g})`} strokeWidth="15" strokeLinecap="round" fill="none" />
        </>
      )}
      <path d="M100 40c46 0 78 30 78 76 0 34-22 62-50 82h-56c-28-20-50-48-50-82 0-46 32-76 78-76z" fill={`url(#${g})`} />
      <path d="M62 44c-14-10-12-30 6-32 14-2 26 8 40 14-16 2-32 8-46 18z" fill={`url(#${g})`} />
      <ellipse cx="78" cy="68" rx="18" ry="9" fill="#fff" opacity=".35" transform="rotate(-30 78 68)" />
      {eyes}
      {brows}
      {mouth}
      {sad && <path d="M150 100q6 12 0 18q-6-6 0-18z" fill="#bfeaff" opacity=".9" />}
      {mood === "think" && <text x="150" y="40" fontSize="38" fontWeight="800" fill="#fff" opacity=".9">?</text>}
      {mood === "sleep" && <text x="146" y="44" fontSize="30" fontWeight="800" fill="#fff" opacity=".85">z</text>}
    </svg>
  );

  if (!float) return body;
  return (
    <motion.div className="inline-block" animate={mood === "cheer" || mood === "wow" ? { y: [0, -14, 0] } : mood === "sleep" ? { y: [0, 2, 0] } : { y: [0, -5, 0] }} transition={{ duration: mood === "cheer" ? 0.7 : 3.2, repeat: Infinity, ease: "easeInOut" }}>
      {body}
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
