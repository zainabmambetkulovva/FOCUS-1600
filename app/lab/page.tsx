"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Box, ChevronLeft, ChevronRight } from "lucide-react";
import { Card, Empty, cn } from "@/components/ui";
import { SCENES, LAB_SUBJECTS, sceneById, type LabSubject } from "@/lib/lab/scenes";
import { SCENE_COMPONENTS } from "@/components/3d/loader";
import { useQualitySetting, type QualitySetting } from "@/lib/lab/quality";
import { useL } from "@/components/3d/kit";

function Quality() {
  const { t } = useL();
  const [q, set] = useQualitySetting();
  const opts: { v: QualitySetting; l: string }[] = [
    { v: "auto", l: t("Авто", "Авто") },
    { v: "high", l: t("Высокое", "Жогорку") },
    { v: "low", l: t("Экономное", "Үнөмдүү") },
    { v: "off", l: t("Без 3D", "3Dсиз") },
  ];
  return (
    <div>
      <div className="text-[12px] text-muted mb-1.5">{t("Качество 3D (для слабых телефонов и экономии трафика)", "3D сапаты (алсыз телефондор жана трафикти үнөмдөө үчүн)")}</div>
      <div className="flex gap-1.5 flex-wrap">
        {opts.map((o) => (
          <button key={o.v} type="button" onClick={() => set(o.v)} className={cn("h-9 px-3 rounded-full text-[13px] font-semibold hairline", q === o.v ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>{o.l}</button>
        ))}
      </div>
    </div>
  );
}

function Inner() {
  const { t, lang } = useL();
  const id = useSearchParams().get("scene");
  const meta = sceneById(id);
  const [sub, setSub] = useState<LabSubject | "all">("all");

  if (meta) {
    const Scene = SCENE_COMPONENTS[meta.id];
    const s = LAB_SUBJECTS[meta.subject];
    return (
      <div className="mx-auto max-w-5xl px-4 lg:px-8 pb-10">
        <header className="safe-top pt-2 pb-3 sticky top-0 z-20 glass -mx-4 px-4 flex items-center gap-2">
          <Link href="/lab" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0" aria-label={t("Назад", "Артка")}><ChevronLeft size={18} /></Link>
          <div className="text-[12px] font-semibold uppercase tracking-[0.08em]" style={{ color: s.color }}>{lang === "ky" ? s.ky : s.ru} · 3D</div>
        </header>
        {Scene ? <Scene key={meta.id} /> : <Empty title={t("Сцена не найдена", "Көрүнүш табылган жок")} />}
        <div className="mt-6"><Quality /></div>
      </div>
    );
  }

  const list = SCENES.filter((x) => sub === "all" || x.subject === sub);
  return (
    <div className="mx-auto max-w-5xl px-4 lg:px-8 pb-10">
      <header className="safe-top pt-2 pb-3 sticky top-0 z-20 glass -mx-4 px-4 flex items-center gap-2">
        <Link href="/study" className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0" aria-label={t("Назад", "Артка")}><ChevronLeft size={18} /></Link>
        <div>
          <div className="text-[11px] text-muted uppercase tracking-[0.08em]">BILIORA</div>
          <h1 className="text-[26px] font-bold tracking-tight leading-tight">{t("3D-лаборатория", "3D-лаборатория")}</h1>
        </div>
      </header>
      <p className="text-[14px] text-muted mb-3">{t("Вращайте модели, меняйте параметры и проверяйте себя на расчётах. Каждая сцена загружается только при открытии.", "Моделдерди буруңуз, параметрлерин өзгөртүңүз жана эсептөөлөр менен өзүңүздү текшериңиз. Ар бир көрүнүш ачылганда гана жүктөлөт.")}</p>
      <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
        {(["all", ...Object.keys(LAB_SUBJECTS)] as (LabSubject | "all")[]).map((k) => (
          <button key={k} type="button" onClick={() => setSub(k)} className={cn("h-9 px-3 rounded-full text-[13px] font-semibold hairline shrink-0", sub === k ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>
            {k === "all" ? t("Все", "Баары") : lang === "ky" ? LAB_SUBJECTS[k].ky : LAB_SUBJECTS[k].ru}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((x) => {
          const s = LAB_SUBJECTS[x.subject];
          return (
            <Link key={x.id} href={`/lab?scene=${x.id}`}>
              <Card className="p-4 h-full flex gap-3 items-start">
                <div className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: `${s.color}22`, color: s.color }}><Box size={22} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: s.color }}>{lang === "ky" ? s.ky : s.ru}{x.solver ? ` · ${t("расчёт", "эсептөө")}` : ""}</div>
                  <div className="text-[16px] font-bold leading-snug">{lang === "ky" ? x.titleKy : x.titleRu}</div>
                  <div className="text-[13px] text-muted mt-0.5 leading-snug">{lang === "ky" ? x.descKy : x.descRu}</div>
                </div>
                <ChevronRight size={18} className="text-muted shrink-0 mt-1" />
              </Card>
            </Link>
          );
        })}
      </div>
      <div className="mt-6"><Quality /></div>
    </div>
  );
}

export default function LabPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
