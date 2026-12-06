"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { BarChart3, CalendarClock, GraduationCap, Settings, Sun } from "lucide-react";
import { cn } from "./ui";

const TABS = [
  { href: "/", label: "Сегодня", icon: Sun },
  { href: "/schedule", label: "Расписание", icon: CalendarClock },
  { href: "/study", label: "Обучение", icon: GraduationCap },
  { href: "/stats", label: "Статистика", icon: BarChart3 },
  { href: "/settings", label: "Настройки", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname() || "/";
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 glass border-t border-[var(--line)] safe-bottom" aria-label="Основная навигация">
      <div className="mx-auto max-w-lg grid grid-cols-5 h-[64px]">
        {TABS.map((t) => {
          const active = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} className="relative flex flex-col items-center justify-center gap-1" aria-current={active ? "page" : undefined}>
              {active && (
                <motion.span layoutId="nav-dot" className="absolute top-1.5 h-1 w-5 rounded-full bg-accent" transition={{ type: "spring", stiffness: 500, damping: 35 }} />
              )}
              <Icon size={22} strokeWidth={active ? 2.3 : 1.8} className={cn("transition-colors", active ? "text-accent" : "text-muted")} />
              <span className={cn("text-[10px] font-semibold tracking-tight", active ? "text-fg" : "text-muted")}>{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
