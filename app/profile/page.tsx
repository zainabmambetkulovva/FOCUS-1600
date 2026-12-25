"use client";
/** Профиль: данные ученика и все личные разделы. Настройки находятся внутри профиля. */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Archive, BarChart3, Bot, ChevronRight, GraduationCap, LogOut, Settings, ShieldCheck, UserRound } from "lucide-react";
import { Lori } from "@/components/Lori";
import { Icon3D } from "@/components/Icon3D";
import { ConfirmSheet, Group, Row, SectionTitle, useToast } from "@/components/ui";
import { useIsOwner, useProfile } from "@/components/ort/common";
import { getAccount, logoutAccount } from "@/lib/client/auth";
import { talkStatus } from "@/lib/client/talk";

export default function ProfilePage() {
  const p = useProfile();
  const account = useLiveQuery(async () => (await getAccount()) ?? null, []);
  const owner = useIsOwner();
  const toast = useToast();
  const [outOpen, setOutOpen] = useState(false);
  const [ai, setAi] = useState<boolean | null | "error">(null);

  useEffect(() => {
    talkStatus().then((s) => setAi(s.configured)).catch(() => setAi("error"));
  }, []);

  const name = p ? `${p.firstName} ${p.lastName}`.trim() : "";
  const sub = p ? [p.school, p.grade && `${p.grade} класс`].filter(Boolean).join(" · ") : "";

  return (
    <div className="pb-6">
      <header className="hero safe-top px-5 pb-8 rounded-b-[36px] shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
        <div className="pt-5 flex items-center gap-4">
          <div className="h-[84px] w-[84px] rounded-[30px] bg-white/20 flex items-center justify-center shrink-0 overflow-hidden">
            <Lori mood="happy" size={70} bodyOnly float={false} />
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-white/80 uppercase tracking-[0.08em]">Профиль</div>
            <h1 className="text-[24px] leading-tight font-extrabold tracking-tight truncate">{name || "Ученик"}</h1>
            <div className="text-[13px] text-white/85 truncate">{account?.email ?? ""}</div>
            {sub && <div className="text-[12px] text-white/75 truncate">{sub}</div>}
          </div>
        </div>
      </header>

      <div className="px-4 mt-4">
        <div className="grid grid-cols-2 gap-3">
          <Link href="/settings" className="rounded-[28px] bg-card hairline card p-4 flex flex-col gap-3 active:scale-[0.98] transition-transform">
            <Icon3D icon={Settings} tone="blue" size={44} />
            <div><div className="text-[16px] font-extrabold">Настройки</div><div className="text-[12px] text-muted">Режим дня, уведомления, тема</div></div>
          </Link>
          <Link href="/stats" className="rounded-[28px] bg-card hairline card p-4 flex flex-col gap-3 active:scale-[0.98] transition-transform">
            <Icon3D icon={BarChart3} tone="green" size={44} />
            <div><div className="text-[16px] font-extrabold">Статистика</div><div className="text-[12px] text-muted">Учёба и результаты</div></div>
          </Link>
        </div>

        <SectionTitle>Моё</SectionTitle>
        <Group>
          <Link href="/ort/profile" className="block"><Row icon={<UserRound size={17} />} title="Данные ученика" subtitle="Имя, школа, класс, язык, предметы ОРТ" right={<ChevronRight size={16} className="text-muted" />} /></Link>
          <Link href="/settings#subjects" className="block"><Row icon={<GraduationCap size={17} />} title="Мои предметы" subtitle="Какие предметы показывать в обучении" right={<ChevronRight size={16} className="text-muted" />} /></Link>
          <Link href="/talk/archive" className="block"><Row icon={<Archive size={17} />} title="Архив разговоров с Лори" right={<ChevronRight size={16} className="text-muted" />} /></Link>
        </Group>

        <SectionTitle>ИИ-собеседник</SectionTitle>
        <Group>
          <Link href="/talk" className="block">
            <Row
              icon={<Bot size={17} />}
              title={ai === true ? "Подключён" : ai === false ? "Не подключён" : ai === "error" ? "Статус неизвестен" : "Проверяю…"}
              subtitle={ai === false ? "На сервере нет ключа GROQ_API_KEY. После добавления ключа в Vercel нужен новый деплой (Redeploy)." : ai === "error" ? "Не удалось связаться с сервером" : "Нажмите, чтобы поговорить с Лори"}
              right={<ChevronRight size={16} className="text-muted" />}
            />
          </Link>
        </Group>

        <SectionTitle>Аккаунт</SectionTitle>
        <Group>
          <Link href="/admin" className="block"><Row icon={<ShieldCheck size={17} />} title="Админ-панель" subtitle={owner ? "Ученики, контент, безопасность" : "Только для администратора: вход по email и паролю"} right={<ChevronRight size={16} className="text-muted" />} /></Link>
          <Row icon={<LogOut size={17} />} title="Выйти из аккаунта" danger onClick={() => setOutOpen(true)} />
        </Group>
      </div>

      <ConfirmSheet
        open={outOpen}
        onClose={() => setOutOpen(false)}
        title="Выйти из аккаунта?"
        text="Данные останутся в аккаунте на сервере. С этого устройства они будут удалены; чтобы вернуться, войдите по email и паролю."
        confirmLabel="Выйти"
        onConfirm={async () => {
          try {
            await logoutAccount();
            window.location.replace("/");
          } catch (e) {
            toast({ text: e instanceof Error ? e.message : "Не удалось выйти", kind: "error" });
          }
        }}
      />
    </div>
  );
}
