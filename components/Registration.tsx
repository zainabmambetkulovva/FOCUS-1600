"use client";
import { useState } from "react";
import { Button, Field, Segmented, cn } from "./ui";
import { saveProfile } from "@/lib/client/ort";
import type { StudentProfile } from "@/lib/types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const REG_SKIP_KEY = "focus1600.regSkipped";

/**
 * Регистрация ученика при первом запуске. Вход по-прежнему по ключу устройства
 * (без пароля): анкета сохраняется в существующий профиль ученика и
 * синхронизируется в базу под ключом этого устройства.
 */
export function Registration({ profile, onSkip }: { profile: StudentProfile; onSkip: () => void }) {
  const [f, setF] = useState(profile);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const ky = f.uiLang === "ky";
  const set = <K extends keyof StudentProfile>(k: K, v: StudentProfile[K]) => setF({ ...f, [k]: v });
  const toggleDir = (v: string) => set("directions", f.directions.includes(v) ? f.directions.filter((x) => x !== v) : [...f.directions, v]);

  const errors = {
    firstName: !f.firstName.trim() ? (ky ? "Атыңызды жазыңыз" : "Укажите имя") : null,
    lastName: !f.lastName.trim() ? (ky ? "Фамилияңызды жазыңыз" : "Укажите фамилию") : null,
    email: f.email && !EMAIL_RE.test(f.email) ? (ky ? "Email туура эмес" : "Неверный email") : null,
    birthDate: f.birthDate && (f.birthDate < "1950-01-01" || f.birthDate > new Date().toISOString().slice(0, 10)) ? (ky ? "Туулган күн туура эмес" : "Неверная дата рождения") : null,
    directions: f.directions.length === 0 ? (ky ? "Жок дегенде бир багытты тандаңыз" : "Выберите хотя бы одно направление") : null,
  };
  const valid = Object.values(errors).every((e) => !e);
  const err = (k: keyof typeof errors) => (tried ? errors[k] ?? undefined : undefined);

  const submit = async () => {
    setTried(true);
    if (!valid || busy) return;
    setBusy(true);
    try {
      await saveProfile({
        ...f,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        school: f.school.trim(),
        grade: f.grade.trim(),
        explainLang: f.uiLang,
        taskLang: f.uiLang,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh mx-auto max-w-lg px-5 safe-top pb-10">
      <div className="pt-8 pb-5 flex items-center gap-3">
        <div className="h-12 w-12 rounded-[16px] bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center text-white font-black text-[18px] glow">F</div>
        <div>
          <div className="text-[12px] tracking-[0.25em] text-muted font-semibold">FOCUS 1600</div>
          <h1 className="text-[26px] leading-tight font-bold">{ky ? "Катталуу" : "Регистрация"}</h1>
        </div>
      </div>

      <div className="mb-4">
        <Segmented value={f.uiLang} onChange={(v) => set("uiLang", v)} options={[{ value: "ru", label: "Русский" }, { value: "ky", label: "Кыргызча" }]} />
      </div>

      <Field label={ky ? "Аты *" : "Имя *"} hint={err("firstName")}>
        <input className="field" maxLength={80} value={f.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" />
      </Field>
      <Field label={ky ? "Фамилиясы *" : "Фамилия *"} hint={err("lastName")}>
        <input className="field" maxLength={80} value={f.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" />
      </Field>
      <Field label={ky ? "Туулган күнү" : "Дата рождения"} hint={err("birthDate")}>
        <input className="field" type="date" value={f.birthDate ?? ""} onChange={(e) => set("birthDate", e.target.value || null)} />
      </Field>
      <div className="grid grid-cols-[1fr_96px] gap-3">
        <Field label={ky ? "Мектеп" : "Школа"}>
          <input className="field" maxLength={200} value={f.school} onChange={(e) => set("school", e.target.value)} />
        </Field>
        <Field label={ky ? "Класс" : "Класс"}>
          <input className="field" maxLength={20} value={f.grade} onChange={(e) => set("grade", e.target.value)} inputMode="numeric" />
        </Field>
      </div>
      <Field label="Email" hint={err("email")}>
        <input className="field" type="email" maxLength={200} value={f.email} onChange={(e) => set("email", e.target.value.trim())} autoComplete="email" />
      </Field>

      <div className="text-[13px] text-muted mb-1.5 px-1">{ky ? "Даярдык багыты *" : "Направление подготовки *"}</div>
      <div className="grid grid-cols-2 gap-3">
        {[["ort", ky ? "ЖРТ" : "ОРТ", "🇰🇬"], ["sat", "SAT", "🎯"]].map(([v, label, icon]) => {
          const on = f.directions.includes(v);
          return (
            <button
              key={v}
              type="button"
              onClick={() => toggleDir(v)}
              aria-pressed={on}
              className={cn("h-14 rounded-2xl hairline text-[16px] font-semibold flex items-center justify-center gap-2 transition-colors", on ? "bg-accent text-white" : "bg-card")}
            >
              <span>{icon}</span>
              {label}
            </button>
          );
        })}
      </div>
      {err("directions") && <div className="text-[12px] text-faint mt-1 px-1">{err("directions")}</div>}

      <p className="text-[12px] text-faint mt-5 leading-relaxed">
        {ky
          ? "Пароль керек эмес: кирүү ушул түзмөктүн ачкычы аркылуу. Маалыматтар сиздин ачкычыңыз менен гана базага сакталат."
          : "Пароль не нужен: вход выполняется по ключу этого устройства. Данные сохраняются в базе только под вашим ключом."}
      </p>

      <Button variant="primary" size="lg" className="w-full mt-4" onClick={submit} disabled={busy}>
        {ky ? "Катталуу" : "Зарегистрироваться"}
      </Button>
      <button type="button" onClick={onSkip} className="w-full mt-3 h-11 text-[14px] text-muted">
        {ky ? "Кийинчерээк" : "Позже"}
      </button>
    </div>
  );
}
