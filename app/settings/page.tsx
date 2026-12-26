"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Archive,
  Bot,
  AlarmClock,
  Bell,
  BellRing,
  CalendarRange,
  CheckCircle2,
  CircleAlert,
  CircleDashed,
  Cloud,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Moon,
  RefreshCw,
  Share,
  Smartphone,
  SquarePlus,
  Target,
  Trash2,
  Upload,
  UserRound,
  Eraser,
  Mail,
  LogOut,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { useIsOwner, useProfile } from "@/components/ort/common";
import { SubjectBadge } from "@/components/SubjectBadge";
import { changeAccountEmail, changeAccountPassword, getAccount, logoutAccount } from "@/lib/client/auth";
import { saveProfile } from "@/lib/client/ort";
import { STUDY_SUBJECT_IDS, STUDY_SUBJECT_META, chosenSubjects, type StudySubjectId } from "@/lib/starter";
import { Button, Card, ConfirmSheet, Field, Group, Row, Segmented, SectionTitle, Sheet, Toggle, cn, useToast } from "@/components/ui";
import { ModeSheet } from "@/components/ModeSheet";
import { useNow, useSettings, useSyncState } from "@/lib/client/hooks";
import { updateSettings } from "@/lib/client/actions";
import { applyWakeBedToTemplates, clearScheduleAndChecklist } from "@/lib/client/templates";
import { useDay } from "@/lib/client/day";
import { syncNow, api } from "@/lib/client/sync";
import { getMeta } from "@/lib/client/db";
import { encodeRecoveryKey, getCreds } from "@/lib/client/device";
import { restoreFromRecoveryKey, resetProgressEverywhere } from "@/lib/client/bootstrap";
import { decryptBackup, downloadFile, encryptBackup, exportAllJson, importBackup } from "@/lib/client/export";
import { currentSubscription, disablePush, enablePush, getServerStatus, pushSupport, sendTestPush, type ServerStatus } from "@/lib/client/push";
import { dateKey, formatClock, formatDateShort } from "@/lib/time";
import type { Settings } from "@/lib/types";
import { BackHeader } from "@/components/edu/BackHeader";
import { talkStatus } from "@/lib/client/talk";
import { DateField, TimeField } from "@/components/pickers";

export default function SettingsPage() {
  const settings = useSettings();
  if (!settings) return null;
  return (
    <div>
      <BackHeader title="Настройки" sub="Профиль" href="/profile" />
      <div className="px-4">
        <ProfileSection />
        <TalkSection />
        <DaySection />
        <SleepSection s={settings} />
        <NotificationsSection s={settings} />
        <AppearanceSection s={settings} />
        <GoalsSection s={settings} />
        <SyncSection />
        <DataSection />
        <InstallSection />
        <p className="text-center text-[12px] text-faint mt-8 mb-4">BILIORA · v1.0 · Часовой пояс Asia/Bishkek (UTC+6)</p>
      </div>
    </div>
  );
}

function TalkSection() {
  const [ai, setAi] = useState<boolean | null | "error">(null);
  useEffect(() => {
    talkStatus().then((s) => setAi(s.configured)).catch(() => setAi("error"));
  }, []);
  return (
    <>
      <SectionTitle>Разговор с Лори</SectionTitle>
      <Group>
        <Link href="/talk" className="block">
          <Row
            icon={<Bot size={17} />}
            title={ai === true ? "ИИ подключён" : ai === false ? "ИИ не подключён" : ai === "error" ? "ИИ: статус неизвестен" : "ИИ: проверяю…"}
            subtitle={ai === false ? "На сервере нет ключа GROQ_API_KEY. После добавления ключа в Vercel нужен Redeploy." : ai === "error" ? "Не удалось связаться с сервером" : "Открыть разговор"}
          />
        </Link>
        <Link href="/talk/archive" className="block">
          <Row icon={<Archive size={17} />} title="Архив разговоров" />
        </Link>
      </Group>
    </>
  );
}

function ProfileSection() {
  const p = useProfile();
  const account = useLiveQuery(async () => (await getAccount()) ?? null, []);
  const owner = useIsOwner();
  const toast = useToast();
  const [pwOpen, setPwOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [outOpen, setOutOpen] = useState(false);
  const name = p ? `${p.firstName} ${p.lastName}`.trim() : "";
  const sub = p ? [p.school, p.grade && `${p.grade} класс`].filter(Boolean).join(" · ") : "";
  const chosen = chosenSubjects(p?.studySubjects);
  const toggleSubject = async (id: StudySubjectId) => {
    if (!p) return;
    const cur = chosen ? [...chosen] : [...STUDY_SUBJECT_IDS];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (next.length === 0) {
      toast({ text: "Оставьте хотя бы один предмет", kind: "info" });
      return;
    }
    const ordered = STUDY_SUBJECT_IDS.filter((x) => next.includes(x));
    await saveProfile({ studySubjects: ordered, directions: ordered.filter((x) => x === "ort" || x === "sat") });
  };
  return (
    <>
      <SectionTitle>Аккаунт</SectionTitle>
      <Group>
        <Link href="/ort/profile" className="block">
          <Row icon={<UserRound size={17} />} title={name || "Профиль ученика"} subtitle={sub || "Имя, школа, класс, дата рождения"} />
        </Link>
        <Row icon={<Mail size={17} />} title={account?.email ?? "—"} subtitle="Email для входа · нажмите, чтобы изменить" onClick={() => setEmailOpen(true)} />
        <Row icon={<KeyRound size={17} />} title="Сменить пароль" onClick={() => setPwOpen(true)} />
        <Link href="/admin" className="block">
          <Row icon={<ShieldCheck size={17} />} title="Админ-панель" subtitle={owner ? "Контент ОРТ" : "Только для администратора: вход по email и паролю"} />
        </Link>
        <Row icon={<LogOut size={17} />} title="Выйти из аккаунта" danger onClick={() => setOutOpen(true)} />
      </Group>

      <div id="subjects" className="scroll-mt-32">
        <SectionTitle>Мои предметы</SectionTitle>
        <Group>
          {STUDY_SUBJECT_IDS.map((id) => (
            <div key={id} className="flex items-center gap-3 px-4 py-3">
              <SubjectBadge id={id} size={30} />
              <span className="flex-1 text-[15px]">{STUDY_SUBJECT_META[id].titleRu}</span>
              <Toggle checked={chosen === null || chosen.has(id)} onChange={() => void toggleSubject(id)} label={STUDY_SUBJECT_META[id].titleRu} />
            </div>
          ))}
        </Group>
        <p className="text-[12px] text-faint px-2 mt-2">Невыбранные предметы скрываются в «Обучении» и на главном экране. Прогресс по ним сохраняется.</p>
      </div>

      <PasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} />
      <EmailSheet open={emailOpen} onClose={() => setEmailOpen(false)} current={account?.email ?? ""} />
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
    </>
  );
}

function EmailSheet({ open, onClose, current }: { open: boolean; onClose: () => void; current: string }) {
  const [email, setEmail] = useState(current);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  useEffect(() => {
    if (open) {
      setEmail(current);
      setPw("");
      setError(null);
    }
  }, [open, current]);
  return (
    <Sheet open={open} onClose={onClose} title="Смена email">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const v = await changeAccountEmail(pw, email);
            await saveProfile({ email: v });
            toast({ text: "Email изменён", kind: "success" });
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Новый email"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} autoComplete="email" /></Field>
        <Field label="Пароль (для подтверждения)"><input className="field" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></Field>
        {error && <div className="text-danger text-[14px] mb-3 px-1">{error}</div>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !pw || !email || email === current}>{busy ? "Сохраняем…" : "Сохранить email"}</Button>
      </form>
    </Sheet>
  );
}

function PasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Смена пароля">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await changeAccountPassword(cur, next);
            toast({ text: "Пароль изменён. Другие входы завершены.", kind: "success" });
            setCur("");
            setNext("");
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Текущий пароль"><input className="field" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
        <Field label="Новый пароль" hint="Не короче 8 символов"><input className="field" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} /></Field>
        {error && <div className="text-danger text-[14px] mb-3 px-1">{error}</div>}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || !cur || next.length < 8}>{busy ? "Сохраняем…" : "Сменить пароль"}</Button>
      </form>
    </Sheet>
  );
}

function DaySection() {
  const now = useNow(60_000);
  const today = now ? dateKey(now) : null;
  const day = useDay(today);
  const [open, setOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const toast = useToast();
  return (
    <>
      <SectionTitle>Режим дня</SectionTitle>
      <Group>
        <Row icon={<AlarmClock size={17} />} title="Режим на сегодня" subtitle={day?.template ? `${day.template.code} — ${day.template.name}` : "—"} onClick={() => setOpen(true)} />
        <Link href="/schedule" className="block">
          <Row icon={<CalendarRange size={17} />} title="Календарь будущих режимов и редактор" subtitle="Расписание → Календарь / Режимы" />
        </Link>
        <Row icon={<Eraser size={17} />} title="Начать с чистого листа" subtitle="Убрать готовые задачи из расписания и чек-листа" onClick={() => setClearOpen(true)} />
      </Group>
      <ConfirmSheet
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Очистить расписание и чек-лист?"
        text="Будут удалены все пункты режимов дня, задачи на сегодня и будущие дни и пункты чек-листа. Прошлые дни, учебный прогресс и результаты тестов сохранятся. Свои задачи можно будет добавить заново."
        confirmLabel="Очистить"
        onConfirm={async () => {
          if (!today) return;
          const r = await clearScheduleAndChecklist(today);
          toast({ text: `Удалено: ${r.items + r.tasks} задач, ${r.habits} пунктов чек-листа`, kind: "success" });
        }}
      />
      {today && <ModeSheet open={open} onClose={() => setOpen(false)} date={today} plan={day?.plan} currentTemplateId={day?.template?.id} />}
    </>
  );
}

function SleepSection({ s }: { s: Settings }) {
  const [wake, setWake] = useState(s.wakeTime);
  const [bed, setBed] = useState(s.bedTime);
  const [weekend, setWeekend] = useState(false);
  const toast = useToast();
  return (
    <>
      <SectionTitle>Подъём и сон</SectionTitle>
      <Card className="p-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Подъём">
            <TimeField title="Подъём" value={wake} onChange={setWake} />
          </Field>
          <Field label="Отбой">
            <TimeField title="Отбой" value={bed} onChange={setBed} />
          </Field>
        </div>
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-[14px]">Включая выходной режим</span>
          <Toggle checked={weekend} onChange={setWeekend} label="Включая выходной" />
        </div>
        <Button
          className="w-full"
          variant="primary"
          onClick={async () => {
            try {
              await applyWakeBedToTemplates(wake, bed, weekend);
              toast({ text: "Время подъёма и сна обновлено в режимах", kind: "success" });
            } catch (e) {
              toast({ text: (e as Error).message, kind: "error" });
            }
          }}
        >
          Применить к режимам
        </Button>
        <p className="text-[12px] text-faint mt-2">Меняет пункты «Подъём», «Подготовка ко сну» и «Сон» во всех режимах. История прошлых дней не меняется.</p>
      </Card>
    </>
  );
}

function StatusLine({ ok, warn, label, detail }: { ok: boolean; warn?: boolean; label: string; detail?: string }) {
  const Icon = ok ? CheckCircle2 : warn ? CircleDashed : CircleAlert;
  return (
    <div className="flex items-start gap-2.5 py-1.5">
      <Icon size={17} className={cn("mt-0.5 shrink-0", ok ? "text-success" : warn ? "text-warning" : "text-danger")} />
      <div className="min-w-0">
        <div className="text-[14px]">{label}</div>
        {detail && <div className="text-[12px] text-muted">{detail}</div>}
      </div>
    </div>
  );
}

function NotificationsSection({ s }: { s: Settings }) {
  const toast = useToast();
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [sub, setSub] = useState<PushSubscription | null>(null);
  const [support, setSupport] = useState<ReturnType<typeof pushSupport> | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setSupport(pushSupport());
    setSub(await currentSubscription().catch(() => null));
    try {
      setStatus(await getServerStatus());
      setStatusErr(null);
    } catch (e) {
      setStatusErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const fullyWorking = !!(status?.vapidConfigured && status.schedulerActive && sub && support?.permission === "granted" && status.subscriptions > 0 && s.notificationsEnabled);

  return (
    <>
      <SectionTitle>Уведомления</SectionTitle>
      <Card className="p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center", fullyWorking ? "bg-success/15 text-success" : "bg-warning/15 text-warning")}>
            <BellRing size={20} />
          </div>
          <div className="flex-1">
            <div className="font-semibold">{fullyWorking ? "Уведомления работают" : "Уведомления настроены не полностью"}</div>
            <div className="text-[12px] text-muted">Честный статус всех звеньев цепочки</div>
          </div>
          <button aria-label="Обновить статус" onClick={refresh} className="text-muted">
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="border-t border-[var(--line)] pt-2">
          {support?.needsInstall && <StatusLine ok={false} label="Установите приложение на экран «Домой»" detail="В iOS push-уведомления доступны только для установленного PWA (iOS 16.4+)." />}
          <StatusLine ok={!!support?.supported} label="Браузер поддерживает Web Push" />
          <StatusLine ok={support?.permission === "granted"} warn={support?.permission === "default"} label={`Разрешение: ${support?.permission === "granted" ? "выдано" : support?.permission === "denied" ? "запрещено" : "не запрошено"}`} detail={support?.permission === "denied" ? "Включите в Настройки iOS → Уведомления → FOCUS" : undefined} />
          <StatusLine ok={!!sub && (status?.subscriptions ?? 0) > 0} warn={!sub} label={sub ? `Подписка сохранена на сервере (${status?.subscriptions ?? 0})` : "Это устройство не подписано"} />
          <StatusLine ok={!!status?.vapidConfigured} label={status?.vapidConfigured ? "VAPID-ключи настроены на сервере" : "VAPID-ключи не настроены на сервере"} detail={statusErr ?? undefined} />
          <StatusLine
            ok={!!status?.schedulerActive}
            label={status?.schedulerActive ? "Внешний планировщик активен" : "Планировщик не подключён или не запускался > 10 мин"}
            detail={status?.schedulerLastRunAt ? `Последний запуск: ${formatDateShort(dateKey(status.schedulerLastRunAt))} ${formatClock(status.schedulerLastRunAt, false)}` : "Подключите cron-job.org (см. README) — без него напоминания не приходят при закрытом приложении."}
          />
        </div>

        <div className="grid gap-2 mt-3">
          {!sub ? (
            <Button
              variant="primary"
              disabled={busy || !support?.supported || support.needsInstall || !status?.vapidPublicKey}
              onClick={async () => {
                setBusy(true);
                try {
                  await enablePush(status!.vapidPublicKey!);
                  await updateSettings({ notificationsEnabled: true });
                  toast({ text: "Уведомления включены", kind: "success" });
                } catch (e) {
                  toast({ text: (e as Error).message, kind: "error" });
                } finally {
                  setBusy(false);
                  void refresh();
                }
              }}
            >
              <Bell size={18} /> Включить уведомления
            </Button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await sendTestPush();
                    toast({ text: `Отправлено на ${r.delivered} устройств(о)`, kind: "success" });
                  } catch (e) {
                    toast({ text: (e as Error).message, kind: "error" });
                  } finally {
                    setBusy(false);
                    void refresh();
                  }
                }}
              >
                Тестовое
              </Button>
              <Button
                variant="danger"
                disabled={busy}
                onClick={async () => {
                  await disablePush();
                  toast({ text: "Это устройство отписано", kind: "info" });
                  void refresh();
                }}
              >
                Отключить
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Group className="mt-3">
        <Row icon={<Bell size={17} />} title="Напоминания по расписанию" right={<Toggle checked={s.notificationsEnabled} onChange={(v) => updateSettings({ notificationsEnabled: v })} label="Напоминания" />} />
        <div className="px-4 py-3">
          <div className="text-[14px] mb-2">Напоминать заранее</div>
          <Segmented
            value={String(s.notifyLeadMinutes)}
            onChange={(v) => updateSettings({ notifyLeadMinutes: Number(v) })}
            options={[
              { value: "5", label: "5 мин" },
              { value: "10", label: "10 мин" },
              { value: "15", label: "15 мин" },
            ]}
          />
        </div>
        <Row icon={<AlarmClock size={17} />} title="Уведомлять в момент начала" right={<Toggle checked={s.notifyAtStart} onChange={(v) => updateSettings({ notifyAtStart: v })} label="В момент начала" />} />
        <Row icon={<Volume2 size={17} />} title="Звук" subtitle="iOS может игнорировать — зависит от системных настроек" right={<Toggle checked={s.soundEnabled} onChange={(v) => updateSettings({ soundEnabled: v })} label="Звук" />} />
      </Group>
      <p className="text-[12px] text-faint mt-2 px-1">
        Какие пункты присылают уведомления — отмечается колокольчиком в редакторе режимов. При смене режима дня уведомления пересчитываются автоматически после синхронизации. В дни отдыха и болезни напоминания не приходят.
      </p>
    </>
  );
}

function AppearanceSection({ s }: { s: Settings }) {
  return (
    <>
      <SectionTitle>Оформление</SectionTitle>
      <Card className="p-4">
        <div className="flex items-center gap-2 text-[14px] mb-2.5">
          <Moon size={16} className="text-muted" /> Тема
        </div>
        <Segmented
          value={s.theme}
          onChange={(v) => { try { localStorage.setItem("focus1600.theme.chosen", "1"); } catch { /* ignore */ } updateSettings({ theme: v }); }}
          options={[
            { value: "dark", label: "Тёмная" },
            { value: "light", label: "Светлая" },
            { value: "system", label: "Системная" },
          ]}
        />
      </Card>
    </>
  );
}

function GoalsSection({ s }: { s: Settings }) {
  const [exam, setExam] = useState(s.satExamDate ?? "");
  const [target, setTarget] = useState(String(s.satTargetScore));
  const [goal, setGoal] = useState(s.cppGoal);
  const [daily, setDaily] = useState(String(s.dailyStudyGoalMinutes));
  return (
    <>
      <SectionTitle>Цели</SectionTitle>
      <Card className="p-4">
        <Field label="Дата экзамена SAT">
          <DateField title="Дата экзамена SAT" value={exam || null} min={new Date().toISOString().slice(0, 10)} onChange={(v) => { setExam(v ?? ""); void updateSettings({ satExamDate: v }); }} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Цель SAT">
            <input inputMode="numeric" className="field tabular" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 4))} onBlur={() => updateSettings({ satTargetScore: Math.min(1600, Math.max(400, Number(target) || 1600)) })} />
          </Field>
          <Field label="Учёба в день, мин">
            <input inputMode="numeric" className="field tabular" value={daily} onChange={(e) => setDaily(e.target.value.replace(/\D/g, "").slice(0, 3))} onBlur={() => updateSettings({ dailyStudyGoalMinutes: Math.max(10, Number(daily) || 90) })} />
          </Field>
        </div>
        <Field label="Цель по C++">
          <input className="field" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={() => goal.trim() && updateSettings({ cppGoal: goal.trim() })} />
        </Field>
        <div className="flex items-center gap-2 text-[12px] text-faint">
          <Target size={13} /> Цели сохраняются автоматически
        </div>
      </Card>
    </>
  );
}

function SyncSection() {
  const st = useSyncState();
  const rejected = useLiveQuery(() => getMeta<{ key: string; error?: string; at: number }[]>("syncRejected"), []);
  return (
    <div id="sync">
      <SectionTitle>Синхронизация с сервером</SectionTitle>
      <Group>
        <Row
          icon={<Cloud size={17} />}
          title={!st.online ? "Офлайн — изменения сохраняются локально" : st.error ? "Ошибка синхронизации" : st.syncing ? "Синхронизация…" : "Синхронизировано"}
          subtitle={st.error ?? (st.lastSyncAt ? `Последняя: ${formatDateShort(dateKey(st.lastSyncAt))} ${formatClock(st.lastSyncAt, false)}` : "Ещё не выполнялась")}
          right={
            <button onClick={() => syncNow()} aria-label="Синхронизировать сейчас" className="text-accent">
              <RefreshCw size={18} className={st.syncing ? "animate-spin" : ""} />
            </button>
          }
        />
        <Row icon={<Database size={17} />} title="В очереди на отправку" right={<span className="tabular text-muted">{st.pending}</span>} />
      </Group>
      {!!rejected?.length && <p className="text-[12px] text-warning mt-2 px-1">Отклонено сервером: {rejected.length} изменений (последнее: {rejected[rejected.length - 1].error}).</p>}
    </div>
  );
}

function DataSection() {
  const toast = useToast();
  const [keyOpen, setKeyOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [encOpen, setEncOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (f: File) => {
    const text = await f.text();
    let obj: { encrypted?: boolean };
    try {
      obj = JSON.parse(text);
    } catch {
      toast({ text: "Файл не является JSON", kind: "error" });
      return;
    }
    if (obj.encrypted) {
      setPendingImport(text);
      return;
    }
    await doImport(obj);
  };
  const doImport = async (obj: unknown) => {
    try {
      const { deviceId } = await getCreds();
      const n = await importBackup(obj, deviceId);
      toast({ text: `Импортировано записей: ${n}`, kind: "success" });
      void syncNow();
    } catch (e) {
      toast({ text: (e as Error).message, kind: "error" });
    }
  };

  return (
    <>
      <SectionTitle>Данные и резервные копии</SectionTitle>
      <Group>
        <Row icon={<KeyRound size={17} />} title="Ключ восстановления" subtitle="Перенос данных на новый iPhone" onClick={() => setKeyOpen(true)} />
        <Row icon={<Smartphone size={17} />} title="Восстановить по ключу" onClick={() => setRestoreOpen(true)} />
        <Row
          icon={<Download size={17} />}
          title="Резервная копия (JSON)"
          subtitle="Все данные с этого устройства"
          onClick={async () => {
            const data = await exportAllJson();
            await downloadFile(`focus1600-backup-${dateKey(Date.now())}.json`, JSON.stringify(data), "application/json");
          }}
        />
        <Row icon={<Lock size={17} />} title="Зашифрованная копия" subtitle="AES-256-GCM с паролем" onClick={() => setEncOpen(true)} />
        <Row
          icon={<Cloud size={17} />}
          title="Копия с сервера"
          onClick={async () => {
            try {
              const data = await api<unknown>("/api/backup");
              await downloadFile(`focus1600-server-${dateKey(Date.now())}.json`, JSON.stringify(data), "application/json");
            } catch (e) {
              toast({ text: (e as Error).message, kind: "error" });
            }
          }}
        />
        <Row icon={<Upload size={17} />} title="Импорт из файла" subtitle="JSON или зашифрованная копия; дубли не создаются" onClick={() => fileRef.current?.click()} />
        <Row icon={<Trash2 size={17} />} title="Сбросить прогресс" danger onClick={() => setResetOpen(true)} />
      </Group>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFile(f);
          e.target.value = "";
        }}
      />
      <RecoveryKeySheet open={keyOpen} onClose={() => setKeyOpen(false)} />
      <RestoreSheet open={restoreOpen} onClose={() => setRestoreOpen(false)} />
      <EncryptSheet open={encOpen} onClose={() => setEncOpen(false)} />
      <DecryptSheet
        text={pendingImport}
        onClose={() => setPendingImport(null)}
        onDecrypted={async (obj) => {
          setPendingImport(null);
          await doImport(obj);
        }}
      />
      <ConfirmSheet
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Сбросить прогресс?"
        text="Будут удалены планы дней, отметки, сессии, результаты SAT, ошибки, словарь и прогресс C++ — на этом устройстве и на сервере. Режимы, привычки и настройки сохранятся. Сначала сделайте резервную копию."
        confirmLabel="Сбросить"
        requireText="СБРОС"
        onConfirm={async () => {
          try {
            await resetProgressEverywhere();
            toast({ text: "Прогресс сброшен", kind: "success" });
          } catch (e) {
            toast({ text: `Не удалось: ${(e as Error).message}. Нужен интернет.`, kind: "error" });
          }
        }}
      />
    </>
  );
}

function RecoveryKeySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [key, setKey] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const toast = useToast();
  useEffect(() => {
    if (open) void getCreds().then((c) => setKey(encodeRecoveryKey(c)));
    else setShow(false);
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Ключ восстановления">
      <p className="text-[14px] text-muted mb-3">
        Это единственный ключ доступа к вашим данным на сервере. Сохраните его в «Пароли» iCloud или другом менеджере паролей. Никому не передавайте.
      </p>
      <div className="rounded-2xl bg-card-2 hairline p-3.5 font-mono text-[12.5px] break-all select-all min-h-[70px]">{show ? key : "•".repeat(48)}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <Button onClick={() => setShow((s) => !s)}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />} {show ? "Скрыть" : "Показать"}
        </Button>
        <Button
          variant="primary"
          onClick={async () => {
            if (!key) return;
            try {
              await navigator.clipboard.writeText(key);
              toast({ text: "Скопировано", kind: "success" });
            } catch {
              setShow(true);
              toast({ text: "Скопируйте вручную", kind: "info" });
            }
          }}
        >
          <Copy size={16} /> Копировать
        </Button>
      </div>
    </Sheet>
  );
}

function RestoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Восстановить по ключу">
      <p className="text-[14px] text-muted mb-3">Локальные данные этого устройства будут заменены данными из облака для указанного ключа. Нужен интернет.</p>
      <Field label="Ключ восстановления">
        <textarea className="field font-mono text-[13px] min-h-[90px]" value={key} onChange={(e) => setKey(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="F1600-…" />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={busy || !key.trim()}
        onClick={async () => {
          setBusy(true);
          try {
            await restoreFromRecoveryKey(key.trim());
            toast({ text: "Данные восстановлены", kind: "success" });
            setTimeout(() => location.replace("/"), 600);
          } catch (e) {
            toast({ text: (e as Error).message, kind: "error" });
          } finally {
            setBusy(false);
          }
        }}
      >
        Восстановить
      </Button>
    </Sheet>
  );
}

function EncryptSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Зашифрованная копия">
      <p className="text-[14px] text-muted mb-3">Файл шифруется на устройстве (PBKDF2 + AES-256-GCM). Без пароля его нельзя восстановить.</p>
      <Field label="Пароль (мин. 8 символов)">
        <input type="password" className="field" value={p1} onChange={(e) => setP1(e.target.value)} autoComplete="new-password" />
      </Field>
      <Field label="Повторите пароль">
        <input type="password" className="field" value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={p1.length < 8 || p1 !== p2}
        onClick={async () => {
          const data = await exportAllJson();
          const text = await encryptBackup(data, p1);
          await downloadFile(`focus1600-encrypted-${dateKey(Date.now())}.json`, text, "application/json");
          setP1("");
          setP2("");
          toast({ text: "Зашифрованная копия создана", kind: "success" });
          onClose();
        }}
      >
        <Share size={18} /> Создать
      </Button>
    </Sheet>
  );
}

function DecryptSheet({ text, onClose, onDecrypted }: { text: string | null; onClose: () => void; onDecrypted: (o: unknown) => void }) {
  const [p, setP] = useState("");
  const toast = useToast();
  return (
    <Sheet open={!!text} onClose={onClose} title="Пароль резервной копии">
      <Field label="Пароль">
        <input type="password" className="field" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" />
      </Field>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          try {
            const obj = await decryptBackup(text!, p);
            setP("");
            onDecrypted(obj);
          } catch {
            toast({ text: "Неверный пароль или повреждённый файл", kind: "error" });
          }
        }}
      >
        Расшифровать и импортировать
      </Button>
    </Sheet>
  );
}

function InstallSection() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => setStandalone(pushSupport().standalone), []);
  return (
    <>
      <SectionTitle>Установка на iPhone</SectionTitle>
      <Card className="p-4">
        {standalone ? (
          <div className="flex items-center gap-2 text-success font-semibold">
            <CheckCircle2 size={18} /> Приложение установлено
          </div>
        ) : (
          <ol className="grid gap-3 text-[14px]">
            <li className="flex gap-3">
              <span className="h-6 w-6 rounded-full bg-accent-soft text-accent text-[12px] font-bold flex items-center justify-center shrink-0">1</span>
              Откройте сайт в Safari (не в Chrome и не во встроенном браузере).
            </li>
            <li className="flex gap-3">
              <span className="h-6 w-6 rounded-full bg-accent-soft text-accent text-[12px] font-bold flex items-center justify-center shrink-0">2</span>
              <span>
                Нажмите <Share size={14} className="inline -mt-1" /> «Поделиться» внизу экрана.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="h-6 w-6 rounded-full bg-accent-soft text-accent text-[12px] font-bold flex items-center justify-center shrink-0">3</span>
              <span>
                Выберите <SquarePlus size={14} className="inline -mt-1" /> «На экран Домой» → «Добавить».
              </span>
            </li>
            <li className="flex gap-3">
              <span className="h-6 w-6 rounded-full bg-accent-soft text-accent text-[12px] font-bold flex items-center justify-center shrink-0">4</span>
              Откройте FOCUS с экрана «Домой» и включите уведомления в этом разделе.
            </li>
          </ol>
        )}
        <p className="text-[12px] text-faint mt-3">Приложение работает без интернета: часы, расписание, таймеры и отметки сохраняются на устройстве и синхронизируются при подключении.</p>
      </Card>
    </>
  );
}
