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
  const face = `lf${uid}`;
  const bod = `lo${uid}`;
  const eyesClosed = mood === "sleep";
  const happyEyes = mood === "cheer" || mood === "proud";
  const love = mood === "love";
  const wow = mood === "wow";
  const wink = mood === "wink";
  const sad = mood === "sad";
  const talk = mood === "talk";
  const think = mood === "think";
  const NAVY = "#0c1a4f";
  const OUT = "#1760e8";

  // руки (толстые линии со скруглёнными концами): левая — со стороны зрителя слева
  const armL =
    mood === "wave" || mood === "wink" ? "M440 960 C330 985 230 935 215 805"
    : mood === "cheer" || mood === "love" ? "M440 950 C300 960 120 880 70 760"
    : think ? "M440 980 C350 1005 325 945 350 890"
    : "M440 960 C385 1050 335 1150 325 1215";
  const armR =
    mood === "cheer" ? "M640 950 C800 960 930 880 975 760"
    : mood === "proud" ? "M640 950 C770 1000 750 1095 650 1115"
    : "M640 940 C720 1040 742 1150 722 1215";

  const mouth = sad ? (
    <path d="M400 705 Q545 610 690 690" stroke={NAVY} strokeWidth="18" strokeLinecap="round" fill="none" />
  ) : talk ? (
    <ellipse cx="545" cy="655" rx="55" ry="30" fill={NAVY}>
      <animate attributeName="ry" values="14;46;18;40;14" dur="0.7s" repeatCount="indefinite" />
    </ellipse>
  ) : wow ? (
    <ellipse cx="545" cy="690" rx="42" ry="58" fill={NAVY} />
  ) : mood === "cheer" || love ? (
    <path d="M360 575 Q520 770 705 595 Q540 640 360 575z" fill={NAVY} />
  ) : mood === "listen" || eyesClosed ? (
    <path d="M450 640 Q545 690 640 640" stroke={NAVY} strokeWidth="18" strokeLinecap="round" fill="none" />
  ) : (
    <path d="M368 580 Q480 735 702 610" stroke={NAVY} strokeWidth="18" strokeLinecap="round" fill="none" />
  );

  const brows = sad ? (
    <path d="M405 395 Q450 380 497 372M598 372 Q645 380 690 410" stroke="#1e4aa8" strokeWidth="22" strokeLinecap="round" fill="none" />
  ) : think ? (
    <path d="M410 372 Q450 345 495 360M600 350 Q645 322 690 345" stroke="#1e4aa8" strokeWidth="22" strokeLinecap="round" fill="none" />
  ) : (
    <path d="M410 368 Q450 342 495 356M595 378 Q640 352 688 398" stroke="#1e4aa8" strokeWidth="22" strokeLinecap="round" fill="none" />
  );

  const eyeL = (r = 1) => <ellipse cx="437" cy="490" rx={88 * r} ry={95 * r} fill="#fff" />;
  const eyeR = (r = 1) => <ellipse cx="627" cy="515" rx={88 * r} ry={95 * r} fill="#fff" />;
  const pupils = (dx = 0, dy = 0) => (
    <>
      <circle cx={452 + dx} cy={497 + dy} r="66" fill={NAVY} />
      <circle cx={620 + dx} cy={520 + dy} r="68" fill={NAVY} />
      <ellipse cx={428 + dx} cy={462 + dy} rx="13" ry="11" fill="#fff" />
      <ellipse cx={591 + dx} cy={485 + dy} rx="12" ry="10" fill="#fff" />
    </>
  );

  const eyes = eyesClosed ? (
    <path d="M360 500 Q437 570 515 500M550 525 Q627 595 705 525" stroke={NAVY} strokeWidth="20" strokeLinecap="round" fill="none" />
  ) : happyEyes ? (
    <path d="M355 540 Q437 420 520 540M545 560 Q627 440 710 560" stroke={NAVY} strokeWidth="24" strokeLinecap="round" fill="none" />
  ) : love ? (
    <>
      <path d="M437 570 C340 500 350 410 405 410 C430 410 437 435 437 435 C437 435 446 410 470 410 C525 410 535 500 437 570z" fill="#ff4f7b" />
      <path d="M627 590 C530 520 540 430 595 430 C620 430 627 455 627 455 C627 455 636 430 660 430 C715 430 725 520 627 590z" fill="#ff4f7b" />
    </>
  ) : wink ? (
    <>
      {eyeL()}
      <circle cx="452" cy="497" r="66" fill={NAVY} />
      <ellipse cx="428" cy="462" rx="13" ry="11" fill="#fff" />
      <path d="M545 540 Q627 600 710 540" stroke={NAVY} strokeWidth="22" strokeLinecap="round" fill="none" />
    </>
  ) : (
    <>
      {eyeL(wow ? 1.12 : 1)}
      {eyeR(wow ? 1.12 : 1)}
      {think ? pupils(18, -22) : listen_(mood) ? pupils(0, 4) : pupils()}
    </>
  );

  const svg = (
    <svg width={size} height={bodyOnly ? (size * 900) / 860 : size * 1.5} viewBox={bodyOnly ? "120 10 860 900" : "0 0 1024 1536"} role="img" aria-label={`Лори: ${MOOD_LABEL[mood]}`} className={className} style={{ overflow: "visible" }}>
      <defs>
        <radialGradient id={face} gradientUnits="userSpaceOnUse" cx="560" cy="660" r="560">
          <stop offset="0" stopColor="#88f2ff" />
          <stop offset=".5" stopColor="#37cbff" />
          <stop offset="1" stopColor="#1a86ff" />
        </radialGradient>
        <linearGradient id={bod} gradientUnits="userSpaceOnUse" x1="0" y1="880" x2="0" y2="1480">
          <stop offset="0" stopColor="#38cdff" />
          <stop offset="1" stopColor="#1678ff" />
        </linearGradient>
      </defs>
      {!bodyOnly && <ellipse cx="560" cy="1470" rx="300" ry="26" fill="#1d1a7a" opacity=".16" />}
      {!bodyOnly && (
        <g stroke={OUT} strokeWidth="5" strokeLinejoin="round">
          {/* руки */}
          <path d={armR} stroke={OUT} strokeWidth="92" strokeLinecap="round" fill="none" />
          <path d={armR} stroke={`url(#${bod})`} strokeWidth="82" strokeLinecap="round" fill="none" />
          <path d={armL} stroke={OUT} strokeWidth="92" strokeLinecap="round" fill="none" />
          <path d={armL} stroke={`url(#${bod})`} strokeWidth="82" strokeLinecap="round" fill="none" />
          {/* туловище и ноги */}
          <path d="M440 880 L440 1170 C440 1230 420 1330 418 1405 C340 1420 340 1480 420 1486 L520 1486 C545 1460 535 1420 533 1405 L535 1165 C535 1150 545 1150 548 1165 C548 1290 570 1350 575 1405 C560 1450 570 1480 600 1486 L690 1486 C790 1480 790 1420 700 1400 C690 1300 650 1190 640 1050 L640 880 Z" fill={`url(#${bod})`} />
        </g>
      )}
      {/* голова-капля с хохолком */}
      <g stroke={OUT} strokeWidth="5" strokeLinejoin="round">
        <path d="M262 150 C262 70 340 28 420 52 C470 68 500 130 580 152 L560 240 L330 235 C285 232 262 195 262 150Z" fill={`url(#${face})`} />
        <path d="M160 540 C160 340 330 188 565 188 C800 188 940 345 940 545 C940 700 840 790 715 850 C665 875 650 895 645 930 L440 930 C440 890 420 870 360 835 C230 765 160 660 160 540Z" fill={`url(#${face})`} />
      </g>
      <path d="M230 435 C245 380 275 340 320 310" stroke="#fff" strokeWidth="16" strokeLinecap="round" opacity=".55" fill="none" />
      {eyes}
      {brows}
      {mouth}
      {sad && <path d="M860 600 q38 60 0 90 q-40 -30 0 -90z" fill="#c4f0ff" stroke={OUT} strokeWidth="4" />}
      {think && <text x="800" y="200" fontSize="190" fontWeight="800" fill="#fff" stroke={OUT} strokeWidth="6">?</text>}
      {eyesClosed && <text x="840" y="190" fontSize="150" fontWeight="800" fill="#fff" stroke={OUT} strokeWidth="6">z</text>}
      {mood === "wave" || mood === "wink" ? <ellipse cx="300" cy="815" rx="38" ry="46" fill={`url(#${bod})`} stroke={OUT} strokeWidth="5" transform="rotate(-20 300 815)" /> : null}
    </svg>
  );

  if (!float) return svg;
  return (
    <motion.div className="inline-block" animate={mood === "cheer" || mood === "wow" ? { y: [0, -14, 0] } : mood === "sleep" ? { y: [0, 2, 0] } : { y: [0, -5, 0] }} transition={{ duration: mood === "cheer" ? 0.7 : 3.2, repeat: Infinity, ease: "easeInOut" }}>
      {svg}
    </motion.div>
  );
}

const listen_ = (m: LoriMood) => m === "listen";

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
