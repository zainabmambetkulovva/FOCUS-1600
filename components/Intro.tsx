"use client";
/** Заставка при запуске: ровно 5 секунд. Логотип собирается по буквам, Лори выпрыгивает и машет, затем приложение открывается. */
import { useEffect, useState } from "react";
import { AnimatedLogo } from "./Logo";

const SEEN = "bilora.intro"; // один раз за запуск; повторный показ скрывает скрипт в app/layout.tsx
const TOTAL_MS = 5000; // последние 0,45 с — раскрытие (.intro в app/globals.css)

export function Intro() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (document.documentElement.dataset.intro === "seen") {
      setShow(false);
      return;
    }
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        /* приватный режим */
      }
      setShow(false);
    }, TOTAL_MS);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div data-testid="intro" className="intro fixed inset-0 z-[200] flex items-center justify-center bg-white overflow-hidden">
      <AnimatedLogo className="w-[92vw] max-w-[680px] h-auto" />
    </div>
  );
}
