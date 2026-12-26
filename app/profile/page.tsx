"use client";
/** Профиль: баннер, ученик (имя, школа, класс), статистика; кнопка настроек — в самом низу. */
import Link from "next/link";
import { ChevronRight, GraduationCap, School, Settings, UserRound } from "lucide-react";
import { Lori } from "@/components/Lori";
import { StatsView } from "@/components/StatsView";
import { Group, Row, SectionTitle } from "@/components/ui";
import { useProfile } from "@/components/ort/common";

export default function ProfilePage() {
  const p = useProfile();
  const name = p ? `${p.firstName} ${p.lastName}`.trim() : "";

  return (
    <div className="pb-6">
      <header className="hero safe-top sticky top-0 z-30 px-5 pb-6 rounded-b-[36px] shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
        <div className="pt-5 flex items-center justify-between gap-3">
          <h1 className="text-[28px] font-extrabold tracking-tight">Профиль</h1>
          <Lori mood="happy" size={72} bodyOnly float={false} />
        </div>
      </header>

      <div className="px-4 mt-4">
        <Link href="/ort/profile" className="block" aria-label="Изменить данные ученика">
          <Group>
            <Row icon={<UserRound size={17} />} title={name || "Укажите имя"} subtitle="Ученик" right={<ChevronRight size={16} className="text-muted" />} />
            <Row icon={<School size={17} />} title={p?.school || "Укажите школу"} subtitle="Школа" />
            <Row icon={<GraduationCap size={17} />} title={p?.grade ? `${p.grade} класс` : "Укажите класс"} subtitle="Класс" />
          </Group>
        </Link>

        <SectionTitle action={<Link href="/stats" className="text-[13px] font-semibold text-accent">Подробнее</Link>}>Статистика</SectionTitle>
        <StatsView compact />

        <Link href="/settings" className="mt-6 flex items-center justify-center gap-2 h-14 rounded-[26px] bg-accent text-white text-[16px] font-bold active:scale-[0.98] transition-transform">
          <Settings size={19} /> Настройки
        </Link>
      </div>
    </div>
  );
}
