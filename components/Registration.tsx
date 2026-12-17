"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Button, Field, Segmented, cn } from "./ui";
import { saveProfile } from "@/lib/client/ort";
import { loginAccount, registerAccount } from "@/lib/client/auth";
import { applyStarterSchedule } from "@/lib/client/seed";
import { getCreds } from "@/lib/client/device";
import { STUDY_SUBJECT_IDS, STUDY_SUBJECT_META, chosenSubjects, type StudySubjectId } from "@/lib/starter";
import type { StudentProfile } from "@/lib/types";
import { DateField } from "@/components/pickers";
import { SubjectBadge } from "./SubjectBadge";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Вход и регистрация. Регистрация: email и пароль (проверяются и хранятся на сервере в виде хеша),
 * анкета ученика и предметы, которые он хочет изучать. Вход с другого устройства загружает данные аккаунта.
 */
export function AuthScreen({ profile }: { profile: StudentProfile }) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [lang, setLang] = useState<"ru" | "ky">(profile.uiLang);
  const ky = lang === "ky";
  return (
    <div className="min-h-dvh mx-auto max-w-lg px-5 safe-top pb-10">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="pt-8 pb-6 text-center">
        <motion.div
          initial={{ scale: 0.6, rotate: -8 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          className="mx-auto h-16 w-16 rounded-[20px] bg-gradient-to-br from-[#8B5CF6] to-[#6366F1] flex items-center justify-center text-white font-black text-[22px] glow"
        >
          F
        </motion.div>
        <div className="mt-3 text-[12px] tracking-[0.3em] text-muted font-semibold">FOCUS 1600</div>
        <div className="mt-1 text-[14px] text-muted">{ky ? "ЖРТ, SAT жана тилдерге даярдануу" : "Подготовка к ОРТ, SAT и языкам"}</div>
      </motion.div>

      <div className="grid gap-3 mb-5">
        <Segmented value={mode} onChange={(v) => setMode(v)} options={[{ value: "register", label: ky ? "Катталуу" : "Регистрация" }, { value: "login", label: ky ? "Кирүү" : "Вход" }]} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={mode} initial={{ opacity: 0, x: mode === "login" ? 24 : -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: mode === "login" ? -24 : 24 }} transition={{ duration: 0.22 }}>
          {mode === "register" ? <RegisterForm profile={profile} lang={lang} setLang={setLang} onExists={() => setMode("login")} /> : <LoginForm lang={lang} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function PasswordInput({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input className="field pr-12" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} maxLength={128} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Скрыть пароль" : "Показать пароль"} className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center text-muted">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function ErrorBox({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
          <div className="mt-2 rounded-2xl bg-danger/10 text-danger text-[14px] px-4 py-3">{text}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function LoginForm({ lang }: { lang: "ru" | "ky" }) {
  const ky = lang === "ky";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
          await loginAccount(email, password);
          window.location.replace("/");
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
          setBusy(false);
        }
      }}
    >
      <Field label="Email">
        <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} autoComplete="username" />
      </Field>
      <Field label={ky ? "Сырсөз" : "Пароль"}>
        <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
      </Field>
      <ErrorBox text={error} />
      <Button type="submit" variant="primary" size="lg" className="w-full mt-4" disabled={busy || !email || !password}>
        {busy ? (ky ? "Текшерилүүдө…" : "Проверяем…") : ky ? "Кирүү" : "Войти"}
      </Button>
      <p className="text-[12px] text-faint mt-4 text-center leading-relaxed">
        {ky ? "Кирген соң аккаунтуңуздун маалыматтары ушул түзмөккө жүктөлөт." : "После входа на это устройство загрузятся данные вашего аккаунта."}
      </p>
    </form>
  );
}

function RegisterForm({ profile, lang, setLang, onExists }: { profile: StudentProfile; lang: "ru" | "ky"; setLang: (l: "ru" | "ky") => void; onExists: () => void }) {
  const ky = lang === "ky";
  const [step, setStep] = useState<1 | 2>(1);
  const [f, setF] = useState<StudentProfile>(profile);
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const initial = chosenSubjects(profile.studySubjects);
  const [subjects, setSubjects] = useState<StudySubjectId[]>(initial ? [...initial] : ["ort"]);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof StudentProfile>(k: K, v: StudentProfile[K]) => setF({ ...f, [k]: v });
  const toggle = (id: StudySubjectId) => setSubjects(subjects.includes(id) ? subjects.filter((x) => x !== id) : [...subjects, id]);

  const e1 = {
    email: !EMAIL_RE.test(f.email) ? (ky ? "Email туура эмес" : "Укажите корректный email") : null,
    password: password.length < 8 ? (ky ? "Кеминде 8 белги" : "Не короче 8 символов") : null,
    password2: password2 !== password ? (ky ? "Сырсөздөр дал келбейт" : "Пароли не совпадают") : null,
    firstName: !f.firstName.trim() ? (ky ? "Атыңызды жазыңыз" : "Укажите имя") : null,
    lastName: !f.lastName.trim() ? (ky ? "Фамилияңызды жазыңыз" : "Укажите фамилию") : null,
  };
  const e2 = {
    birthDate: f.birthDate && (f.birthDate < "1950-01-01" || f.birthDate > new Date().toISOString().slice(0, 10)) ? (ky ? "Туулган күн туура эмес" : "Неверная дата рождения") : null,
    subjects: subjects.length === 0 ? (ky ? "Жок дегенде бир предметти тандаңыз" : "Выберите хотя бы один предмет") : null,
  };
  const err = (o: Record<string, string | null>, k: string) => (tried ? o[k] ?? undefined : undefined);

  const next = () => {
    setTried(true);
    if (Object.values(e1).some(Boolean)) return;
    setTried(false);
    setStep(2);
  };

  const submit = async () => {
    setTried(true);
    if (Object.values(e2).some(Boolean) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await registerAccount(f.email, password);
      const ordered = STUDY_SUBJECT_IDS.filter((s) => subjects.includes(s));
      await saveProfile({
        ...f,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        school: f.school.trim(),
        grade: f.grade.trim(),
        email: f.email.trim().toLowerCase(),
        uiLang: lang,
        explainLang: lang,
        taskLang: lang,
        studySubjects: ordered,
        directions: ordered.filter((s) => s === "ort" || s === "sat"),
      });
      const { deviceId } = await getCreds();
      await applyStarterSchedule(deviceId, ordered);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg);
      if (/уже зарегистрирован/.test(msg)) setTimeout(onExists, 1800);
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 mb-4">
        {[1, 2].map((n) => (
          <div key={n} className="h-1.5 flex-1 rounded-full bg-[var(--ring-track)] overflow-hidden">
            <motion.div className="h-full bg-accent" initial={false} animate={{ width: step >= n ? "100%" : "0%" }} transition={{ duration: 0.3 }} />
          </div>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {step === 1 ? (
          <motion.form
            key="s1"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <div className="mb-4">
              <Segmented value={lang} onChange={setLang} options={[{ value: "ru", label: "Русский" }, { value: "ky", label: "Кыргызча" }]} />
            </div>
            <Field label="Email *" hint={err(e1, "email")}>
              <input className="field" type="email" maxLength={200} value={f.email} onChange={(e) => set("email", e.target.value.trim())} autoComplete="username" />
            </Field>
            <Field label={ky ? "Сырсөз *" : "Пароль *"} hint={err(e1, "password") ?? (ky ? "Кеминде 8 белги" : "Не короче 8 символов")}>
              <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
            </Field>
            <Field label={ky ? "Сырсөздү кайталаңыз *" : "Повторите пароль *"} hint={err(e1, "password2")}>
              <PasswordInput value={password2} onChange={setPassword2} autoComplete="new-password" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={ky ? "Аты *" : "Имя *"} hint={err(e1, "firstName")}>
                <input className="field" maxLength={80} value={f.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="given-name" />
              </Field>
              <Field label={ky ? "Фамилиясы *" : "Фамилия *"} hint={err(e1, "lastName")}>
                <input className="field" maxLength={80} value={f.lastName} onChange={(e) => set("lastName", e.target.value)} autoComplete="family-name" />
              </Field>
            </div>
            <Button type="submit" variant="primary" size="lg" className="w-full mt-3">
              {ky ? "Улантуу" : "Далее"}
            </Button>
          </motion.form>
        ) : (
          <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>
            <button type="button" onClick={() => setStep(1)} className="flex items-center gap-1 text-muted text-[14px] mb-3 -ml-1 h-9">
              <ArrowLeft size={16} /> {ky ? "Артка" : "Назад"}
            </button>
            <Field label={ky ? "Туулган күнү" : "Дата рождения"} hint={err(e2, "birthDate")}>
              <DateField title={ky ? "Туулган күнү" : "Дата рождения"} value={f.birthDate} min="1950-01-01" max={new Date().toISOString().slice(0, 10)} startYear={new Date().getFullYear() - 16} placeholder={ky ? "Тандаңыз" : "Выберите дату"} onChange={(v) => set("birthDate", v)} />
            </Field>
            <div className="grid grid-cols-[1fr_96px] gap-3">
              <Field label={ky ? "Мектеп" : "Школа"}>
                <input className="field" maxLength={200} value={f.school} onChange={(e) => set("school", e.target.value)} />
              </Field>
              <Field label="Класс">
                <input className="field" maxLength={20} value={f.grade} onChange={(e) => set("grade", e.target.value)} inputMode="numeric" />
              </Field>
            </div>

            <div className="text-[13px] text-muted mb-2 px-1">{ky ? "Эмнени окугуңуз келет? *" : "Что вы хотите изучать? *"}</div>
            <div className="grid grid-cols-2 gap-2.5">
              {STUDY_SUBJECT_IDS.map((id) => {
                const m = STUDY_SUBJECT_META[id];
                const on = subjects.includes(id);
                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => toggle(id)}
                    aria-pressed={on}
                    className={cn(
                      "h-14 rounded-2xl px-3 flex items-center gap-2.5 text-left text-[14px] font-semibold border transition-colors",
                      on ? "bg-accent-soft border-[var(--accent)] text-fg" : "bg-card border-[var(--line)] text-muted",
                    )}
                  >
                    <SubjectBadge id={id} size={30} />
                    <span className="leading-tight">{ky ? m.titleKy : m.titleRu}</span>
                  </motion.button>
                );
              })}
            </div>
            {err(e2, "subjects") && <div className="text-[12px] text-danger mt-1.5 px-1">{err(e2, "subjects")}</div>}
            <p className="text-[12px] text-faint mt-3 leading-relaxed px-1">
              {ky
                ? "Тандалган предметтер боюнча баштапкы күн тартиби түзүлөт. Аны жана предметтерди кийин «Жөндөөлөрдөн» өзгөртсө болот."
                : "По выбранным предметам будет составлено стартовое расписание. Его и список предметов можно изменить позже в «Настройках»."}
            </p>
            <ErrorBox text={error} />
            <Button variant="primary" size="lg" className="w-full mt-4" onClick={submit} disabled={busy}>
              {busy ? (ky ? "Катталууда…" : "Регистрируем…") : ky ? "Катталуу" : "Зарегистрироваться"}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
