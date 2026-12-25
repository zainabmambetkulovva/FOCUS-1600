"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, GraduationCap, Home, MessageCircle } from "lucide-react";
import { cn } from "./ui";
import { Lori } from "./Lori";

export const TABS = [
  { href: "/", label: "Главная", icon: Home },
  { href: "/schedule", label: "Расписание", icon: CalendarClock },
  { href: "/study", label: "Обучение", icon: GraduationCap },
  { href: "/talk", label: "Разговор", icon: MessageCircle },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  // 3D-лаборатория и ОРТ — часть «Обучения»
  if (href === "/study") return pathname.startsWith("/study") || pathname.startsWith("/ort") || pathname.startsWith("/lab");
  return pathname.startsWith(href);
}

/** Телефон: нижнее меню из четырёх пунктов. */
export function BottomNav() {
  const pathname = usePathname() || "/";
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 safe-bottom" aria-label="Основная навигация">
      <div className="mx-auto max-w-lg bg-[var(--glass)] backdrop-blur-xl rounded-t-[30px] border border-b-0 border-[var(--line)] shadow-[0_-10px_30px_rgba(40,30,160,0.14)] px-2 pt-2 pb-2 grid grid-cols-4 gap-1">
        {TABS.map((t) => {
          const active = isActive(pathname, t.href);
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center justify-center gap-0.5 h-[56px] rounded-[20px] transition-colors", active ? "bg-accent-soft text-accent" : "text-muted")}>
              <Icon size={22} strokeWidth={active ? 2.4 : 1.9} />
              <span className={cn("text-[11px]", active ? "font-extrabold" : "font-semibold")}>{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Ноутбук: боковая панель слева. */
export function SideNav() {
  const pathname = usePathname() || "/";
  return (
    <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[250px] z-40 flex-col gap-1.5 p-4 hero" aria-label="Основная навигация">
      <div className="px-3 pt-3 pb-5">
        <div className="text-[24px] font-extrabold tracking-wide">BILORA</div>
        <div className="text-[12px] opacity-80">учись вместе с Лори</div>
      </div>
      {TABS.map((t) => {
        const active = isActive(pathname, t.href);
        const Icon = t.icon;
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex items-center gap-3 h-12 px-3.5 rounded-[18px] text-[14px] transition-colors", active ? "bg-white text-[#4F46FF] font-extrabold" : "text-white/90 font-semibold hover:bg-white/10")}>
            <Icon size={20} strokeWidth={active ? 2.4 : 2} />
            {t.label}
          </Link>
        );
      })}
      <Link href="/settings" className={cn("flex items-center gap-3 h-11 px-3.5 rounded-[18px] text-[13px] mt-1", pathname.startsWith("/settings") || pathname.startsWith("/stats") ? "bg-white/20 font-bold" : "text-white/80 hover:bg-white/10")}>Профиль и настройки</Link>
      <div className="mt-auto flex justify-center pb-2"><Lori mood="wave" size={104} /></div>
    </aside>
  );
}
