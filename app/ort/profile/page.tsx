"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, Field, SectionTitle, Segmented, Toggle, useToast } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Notice, useCatalog, useProfile } from "@/components/ort/common";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { saveProfile, tr } from "@/lib/client/ort";
import { bestSat } from "@/lib/metrics";
import { t } from "@/lib/ort/i18n";
import type { StudentProfile } from "@/lib/types";
import type { UiLang } from "@/lib/ort/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function ProfilePage() {
  const profile = useProfile();
  const { catalog } = useCatalog();
  const toast = useToast();
  const [form, setForm] = useState<StudentProfile | null>(null);
  useEffect(() => {
    if (profile && !form) setForm(profile);
  }, [profile, form]);
  const summary = useLiveQuery(async () => {
    const [sat, ort] = await Promise.all([db().satResult.toArray(), db().ortAttempt.toArray()]);
    const diag = live(ort).filter((a) => a.testId === "diag-main" && a.status === "finished").sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0))[0];
    return { sat: bestSat(live(sat)), diag, ortCount: live(ort).filter((a) => a.status === "finished").length };
  }, []);

  const lang: UiLang = form?.uiLang ?? "ru";
  if (!form) return <div><BackHeader title={t(lang, "profile")} href="/ort" /></div>;
  const set = (k: keyof StudentProfile, v: unknown) => setForm({ ...form, [k]: v });
  const toggleIn = (k: "directions" | "ortSubjects", v: string) => set(k, form[k].includes(v) ? form[k].filter((x) => x !== v) : [...form[k], v]);
  const emailBad = !!form.email && !EMAIL_RE.test(form.email);
  const ky = lang === "ky";

  return (
    <div className="pb-10">
      <BackHeader title={t(lang, "profile")} sub={t(lang, "ort")} href="/ort" />
      <div className="px-4 mt-3">
        <Notice>{ky ? "Каттоо маалыматтары: пароль керек эмес, кирүү ушул түзмөктүн ачкычы аркылуу. Профиль сиздин ачкычыңыз менен гана базага шайкештелет. Башка колдонуучулар аны көрбөйт; админ-панелде жеке маалыматтар жок." : "Данные регистрации: пароль не нужен, вход по ключу этого устройства. Профиль синхронизируется в базу только под вашим ключом. Другие пользователи его не видят; в админ-панели личных данных нет."}</Notice>

        <SectionTitle>{ky ? "Жалпы профиль" : "Общий профиль"}</SectionTitle>
        <Card className="p-4 -mt-1 grid grid-cols-2 gap-3 text-center">
          <div>
            <div className="text-[12px] text-muted">SAT</div>
            <div className="text-[20px] font-bold">{summary?.sat ? summary.sat.total : "—"}</div>
            <div className="text-[11px] text-faint">{ky ? "эң жакшы жыйынтык" : "лучший результат"}</div>
          </div>
          <div>
            <div className="text-[12px] text-muted">{t(lang, "ort")}</div>
            <div className="text-[20px] font-bold">{summary?.diag ? `${summary.diag.scorePct}%` : "—"}</div>
            <div className="text-[11px] text-faint">{ky ? `диагностика · ${summary?.ortCount ?? 0} тест` : `диагностика · тестов: ${summary?.ortCount ?? 0}`}</div>
          </div>
        </Card>

        <SectionTitle>{ky ? "Окуучу" : "Ученик"}</SectionTitle>
        <Field label={ky ? "Аты" : "Имя"}><input className="field" maxLength={80} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" /></Field>
        <Field label={ky ? "Фамилиясы" : "Фамилия"}><input className="field" maxLength={80} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" /></Field>
        <Field label={ky ? "Туулган күнү" : "Дата рождения"}><input className="field" type="date" value={form.birthDate ?? ""} onChange={(e) => set("birthDate", e.target.value || null)} /></Field>
        <Field label={ky ? "Мектеп" : "Школа"}><input className="field" maxLength={200} value={form.school} onChange={(e) => set("school", e.target.value)} /></Field>
        <Field label={ky ? "Класс" : "Класс"}><input className="field" maxLength={20} value={form.grade} onChange={(e) => set("grade", e.target.value)} inputMode="numeric" /></Field>
        <Field label="Email" hint={emailBad ? (ky ? "Email туура эмес" : "Неверный email") : undefined}><input className="field" type="email" maxLength={200} value={form.email} onChange={(e) => set("email", e.target.value.trim())} autoComplete="email" /></Field>

        <SectionTitle>{ky ? "Даярдык багыты" : "Направление подготовки"}</SectionTitle>
        <Card className="p-4 -mt-1 grid gap-3">
          {[["ort", ky ? "ЖРТ (Кыргызстан)" : "ОРТ (Кыргызстан)"], ["sat", "SAT"]].map(([v, label]) => (
            <div key={v} className="flex items-center justify-between"><span className="text-[15px]">{label}</span><Toggle checked={form.directions.includes(v)} onChange={() => toggleIn("directions", v)} label={label} /></div>
          ))}
        </Card>

        <SectionTitle>{ky ? "Тилдер" : "Языки"}</SectionTitle>
        <div className="grid gap-3 -mt-1">
          {(["uiLang", "explainLang", "taskLang"] as const).map((k) => (
            <div key={k}>
              <div className="text-[13px] text-muted mb-1.5 px-1">{t(lang, k === "uiLang" ? "langUi" : k === "explainLang" ? "langExplain" : "langTask")}</div>
              <Segmented value={form[k]} onChange={(v) => set(k, v)} options={[{ value: "ru", label: "Русский" }, { value: "ky", label: "Кыргызча" }]} />
            </div>
          ))}
          <div className="text-[12px] text-faint px-1">{ky ? "Интерфейс тили ЖРТ бөлүмүнө колдонулат. Тесттин жыйынтыгындагы түшүндүрмөлөр тапшырманын тилинде берилет." : "Язык интерфейса применяется к разделу ОРТ. Объяснения в разборе теста даются на языке задания."}</div>
        </div>

        <SectionTitle>{t(lang, "subjectTests")}</SectionTitle>
        <Card className="p-4 -mt-1 grid gap-3">
          {catalog?.subjects.filter((s) => s.kind === "subject").map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3"><span className="text-[15px]">{s.icon} {tr(lang, s)}</span><Toggle checked={form.ortSubjects.includes(s.id)} onChange={() => toggleIn("ortSubjects", s.id)} label={tr(lang, s)} /></div>
          )) ?? <div className="text-muted text-[14px]">{t(lang, "needInternet")}</div>}
        </Card>

        <Button
          variant="primary"
          size="lg"
          className="w-full mt-6"
          disabled={emailBad}
          onClick={async () => {
            await saveProfile(form);
            toast({ text: t(form.uiLang, "saved"), kind: "success" });
          }}
        >
          {ky ? "Сактоо" : "Сохранить"}
        </Button>
      </div>
    </div>
  );
}
