"use client";
/** Заставка при открытии приложения: 5 секунд — сначала анимация Лори, затем логотип BILORA. */
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lori, type LoriMood } from "./Lori";

const SEEN = "bilora.intro"; // один раз за запуск приложения, не при каждом обновлении страницы
const TOTAL_MS = 5000;
const STEPS: { at: number; mood: LoriMood }[] = [
  { at: 1100, mood: "wink" },
  { at: 2000, mood: "cheer" },
];
const LOGO_AT = 2900;

export function Logo({ className }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- статичный файл, нужен и офлайн
  return <img src="/logo.webp" alt="BILORA" width={1200} height={555} className={className} />;
}

export function Intro() {
  const [show, setShow] = useState(true);
  const [mood, setMood] = useState<LoriMood>("wave");
  const [logo, setLogo] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN) === "1";
    } catch {
      /* приватный режим */
    }
    if (seen) {
      setShow(false);
      return;
    }
    const timers = [
      ...STEPS.map((s) => setTimeout(() => setMood(s.mood), s.at)),
      setTimeout(() => setLogo(true), LOGO_AT),
      setTimeout(() => {
        try {
          sessionStorage.setItem(SEEN, "1");
        } catch {
          /* ignore */
        }
        setShow(false);
      }, TOTAL_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          data-testid="intro"
          className="fixed inset-0 z-[200] flex items-center justify-center bg-white overflow-hidden"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          <AnimatePresence mode="wait">
            {logo ? (
              <motion.div key="logo" initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 180, damping: 16 }} className="w-[88vw] max-w-[620px]">
                <Logo className="w-full h-auto" />
              </motion.div>
            ) : (
              <motion.div key="lori" initial={{ y: "-60vh", scale: 0.6 }} animate={{ y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ type: "spring", stiffness: 140, damping: 13 }}>
                <Lori mood={mood} size={220} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
