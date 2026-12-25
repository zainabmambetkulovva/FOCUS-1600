"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, KeyRound, Lock, LogOut, Mail, Search, Trash2, Unlock } from "lucide-react";
import { Button, Field, Pill, Sheet, cn, useToast } from "@/components/ui";
import { Notice } from "@/components/ort/common";
import { STUDY_SUBJECT_IDS, STUDY_SUBJECT_META, type StudySubjectId } from "@/lib/starter";
import { CATEGORY_META } from "@/lib/defaults";
import { adminCall } from "./api";
import { EmptyLine, Panel, Stat, ago, fmtDate, fmtMinutes, scoreColor } from "./kit";
import { Avatar } from "./Overview";

interface Row {
  id: string;
  email: string;
  name: string;
  school: string;
  grade: string;
  subjects: string[];
  createdAt: number;
  lastSeenAt: number;
  disabled: boolean;
  sessions: number;
  minutes7: number;
  ortCount: number;
  ortAvgPct: number | null;
}

function subjectNames(s: string[]) {
  if (s.includes("*")) return "Все предметы";
  const ids = STUDY_SUBJECT_IDS.filter((x) => s.includes(x));
  return ids.length ? ids.map((x) => STUDY_SUBJECT_META[x as StudySubjectId].titleRu).join(", ") : "Не выбраны";
}

export function Students({ token, selected, onSelect }: { token: string; selected: string | null; onSelect: (id: string | null) => void }) {
  if (selected) return <StudentDetail token={token} id={selected} onBack={() => onSelect(null)} />;
  return <StudentList token={token} onSelect={onSelect} />;
}

type Sort = "createdAt" | "lastSeenAt" | "minutes7" | "ortAvgPct" | "name";

function StudentList({ token, onSelect }: { token: string; onSelect: (id: string) => void }) {
  const [items, setItems] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("createdAt");
  useEffect(() => {
    adminCall<{ items: Row[] }>("/api/admin", token, "GET", "?view=students").then((r) => setItems(r.items), (e: Error) => setError(e.message));
  }, [token]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (items ?? []).filter((x) => !s || `${x.name} ${x.email} ${x.school} ${x.grade}`.toLowerCase().includes(s));
    return [...list].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "ru") : ((b[sort] as number | null) ?? -1) - ((a[sort] as number | null) ?? -1)));
  }, [items, q, sort]);

  if (error) return <Notice tone="warn">{error}</Notice>;
  if (!items) return <EmptyLine>Загрузка…</EmptyLine>;
  const th = (k: Sort, label: string, cls = "") => (
    <th className={cn("py-2.5 px-3 font-semibold text-left whitespace-nowrap", cls)}>
      <button type="button" onClick={() => setSort(k)} className={cn("uppercase tracking-[0.04em] hover:text-fg", sort === k ? "text-accent" : "")}>
        {label}
      </button>
    </th>
  );
  return (
    <div className="grid gap-3">
      <div className="flex gap-2 items-center">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint pointer-events-none z-10" />
          <input className="field" style={{ paddingLeft: 38 }} placeholder="Поиск: имя, email, школа, класс" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="text-[13px] text-muted whitespace-nowrap">{shown.length} из {items.length}</div>
      </div>
      {items.length === 0 ? (
        <Panel>
          <EmptyLine>Пока нет зарегистрированных учеников</EmptyLine>
        </Panel>
      ) : (
        <>
          {/* Таблица (ноутбук) */}
          <div className="hidden md:block rounded-[26px] bg-card hairline overflow-hidden">
            <table className="w-full text-[14px]">
              <thead className="text-[12px] text-muted uppercase tracking-[0.04em] border-b border-[var(--line)]">
                <tr>
                  {th("name", "Ученик")}
                  <th className="py-2.5 px-3 font-semibold text-left">Школа, класс</th>
                  {th("createdAt", "Регистрация")}
                  {th("lastSeenAt", "Активность")}
                  {th("minutes7", "Учёба 7 дн", "text-right")}
                  {th("ortAvgPct", "ОРТ", "text-right")}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {shown.map((x) => (
                  <tr key={x.id} onClick={() => onSelect(x.id)} className="cursor-pointer hover:bg-card-2 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={x.name || x.email} size={32} />
                        <div className="min-w-0">
                          <div className="font-semibold truncate flex items-center gap-2">
                            {x.name || "Без имени"}
                            {x.disabled && <Pill color="#EF4444">заблокирован</Pill>}
                          </div>
                          <div className="text-[12px] text-muted truncate">{x.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-muted">
                      <div className="truncate max-w-[220px]">{[x.school, x.grade && `${x.grade} класс`].filter(Boolean).join(" · ") || "—"}</div>
                    </td>
                    <td className="py-2.5 px-3 text-muted whitespace-nowrap">{fmtDate(x.createdAt)}</td>
                    <td className="py-2.5 px-3 text-muted whitespace-nowrap">{ago(x.lastSeenAt)}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">{x.minutes7 ? fmtMinutes(x.minutes7) : "—"}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {x.ortCount ? (
                        <span>
                          <b style={{ color: scoreColor(x.ortAvgPct) }}>{x.ortAvgPct}%</b> <span className="text-faint text-[12px]">· {x.ortCount}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="pr-3 text-faint">
                      <ChevronRight size={16} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Карточки (телефон) */}
          <ul className="md:hidden grid gap-2">
            {shown.map((x) => (
              <li key={x.id}>
                <button type="button" onClick={() => onSelect(x.id)} className="w-full rounded-[26px] bg-card hairline p-3 flex items-center gap-3 text-left">
                  <Avatar name={x.name || x.email} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold truncate">{x.name || "Без имени"}</div>
                    <div className="text-[12px] text-muted truncate">{x.email}</div>
                    <div className="text-[12px] text-faint mt-0.5">
                      {ago(x.lastSeenAt)} · {x.ortCount ? `ОРТ ${x.ortAvgPct}%` : "ОРТ —"}
                    </div>
                  </div>
                  {x.disabled && <Lock size={16} className="text-danger shrink-0" />}
                  <ChevronRight size={16} className="text-faint shrink-0" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

interface Detail {
  account: { id: string; email: string; createdAt: number; updatedAt: number; disabled: boolean; disabledAt: number | null };
  device: { createdAt: number; lastSeenAt: number; label: string | null } | null;
  profile: { firstName: string; lastName: string; birthDate: string | null; school: string; grade: string; uiLang: string; subjects: string[]; ortSubjects: string[] } | null;
  tokens: { id: string; label: string | null; createdAt: number; lastUsedAt: number }[];
  attempts: { id: string; title: string; kind: string; status: string; scorePct: number | null; correct: number; total: number; startedAt: number; finishedAt: number | null; durationSec: number | null }[];
  mastery: { topicId: string; title: string; subjectId: string; mastery: number; evidence: number; status: string; lastActivityAt: number | null }[];
  study: { days: { date: string; minutes: number }[]; bySubject: Record<string, number>; total30: number };
  counts: { tasks: number; tasksDone: number; lessons: number; vocab: number; errors: number };
}

type Dialog = null | "password" | "email" | "revoke" | "block" | "delete";

function StudentDetail({ token, id, onBack }: { token: string; id: string; onBack: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const load = useCallback(() => adminCall<Detail>("/api/admin", token, "GET", `?view=student&id=${encodeURIComponent(id)}`).then(setD, (e: Error) => setError(e.message)), [token, id]);
  useEffect(() => {
    void load();
  }, [load]);

  const back = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-[14px] text-muted hover:text-fg mb-3">
      <ChevronLeft size={16} /> Все ученики
    </button>
  );
  if (error) return <div>{back}<Notice tone="warn">{error}</Notice></div>;
  if (!d) return <div>{back}<EmptyLine>Загрузка…</EmptyLine></div>;
  const name = d.profile ? `${d.profile.firstName} ${d.profile.lastName}`.trim() : "";
  const finished = d.attempts.filter((a) => a.status === "finished");
  const avg = finished.length ? Math.round(finished.reduce((s, a) => s + (a.scorePct ?? 0), 0) / finished.length) : null;
  const maxDay = Math.max(1, ...d.study.days.map((x) => x.minutes));

  return (
    <div>
      {back}
      <div className="flex flex-wrap items-center gap-4 mb-5">
        <Avatar name={name || d.account.email} size={56} />
        <div className="min-w-0 flex-1">
          <div className="text-[22px] font-bold flex flex-wrap items-center gap-2">
            {name || "Без имени"}
            {d.account.disabled && <Pill color="#EF4444">заблокирован</Pill>}
          </div>
          <div className="text-[14px] text-muted break-all">{d.account.email}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Stat label="Учёба за 30 дней" value={fmtMinutes(d.study.total30)} />
        <Stat label="Тесты ОРТ" value={finished.length} hint={avg == null ? "нет результатов" : `средний ${avg}%`} accent={avg == null ? undefined : scoreColor(avg)} />
        <Stat label="Задачи" value={`${d.counts.tasksDone}/${d.counts.tasks}`} hint="выполнено / всего" />
        <Stat label="Последняя активность" value={<span className="text-[18px]">{ago(d.device?.lastSeenAt)}</span>} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2 grid gap-4 min-w-0">
          <Panel title="Время учёбы по дням (30 дней)">
            <div className="flex items-end gap-[3px] h-32">
              {d.study.days.map((x) => (
                <div key={x.date} className="flex-1 h-full flex items-end" title={`${x.date}: ${x.minutes} мин`}>
                  <div className={cn("w-full rounded-t-[3px]", x.minutes ? "bg-accent" : "bg-card-2")} style={{ height: `${Math.max(3, (x.minutes / maxDay) * 100)}%` }} />
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-faint mt-1.5">
              <span>{d.study.days[0]?.date.slice(5)}</span>
              <span>сегодня</span>
            </div>
            {Object.keys(d.study.bySubject).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {Object.entries(d.study.bySubject)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, v]) => (
                    <Pill key={k} color={(CATEGORY_META as Record<string, { color: string }>)[k]?.color}>
                      {(CATEGORY_META as Record<string, { label: string }>)[k]?.label ?? k}: {fmtMinutes(v)}
                    </Pill>
                  ))}
              </div>
            )}
          </Panel>

          <Panel title="Тесты ОРТ">
            {d.attempts.length === 0 ? (
              <EmptyLine>Ученик ещё не проходил тесты</EmptyLine>
            ) : (
              <div className="overflow-x-auto -mx-4">
                <table className="w-full text-[14px]">
                  <thead className="text-[12px] text-muted uppercase tracking-[0.04em]">
                    <tr>
                      <th className="text-left font-semibold py-2 px-4">Тест</th>
                      <th className="text-left font-semibold py-2 px-2 whitespace-nowrap">Дата</th>
                      <th className="text-right font-semibold py-2 px-2">Время</th>
                      <th className="text-right font-semibold py-2 px-4">Результат</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {d.attempts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2 px-4"><div className="truncate max-w-[320px]">{a.title}</div></td>
                        <td className="py-2 px-2 text-muted whitespace-nowrap">{fmtDate(a.finishedAt ?? a.startedAt, true)}</td>
                        <td className="py-2 px-2 text-right text-muted whitespace-nowrap">{a.durationSec ? fmtMinutes(Math.max(1, Math.round(a.durationSec / 60))) : "—"}</td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          {a.status === "finished" ? (
                            <span><b style={{ color: scoreColor(a.scorePct) }}>{a.scorePct}%</b> <span className="text-faint text-[12px]">{a.correct}/{a.total}</span></span>
                          ) : (
                            <span className="text-muted">не завершён</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Освоение тем ОРТ">
            {d.mastery.length === 0 ? (
              <EmptyLine>Данных пока нет — появятся после уроков и тестов</EmptyLine>
            ) : (
              <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {d.mastery.map((m) => (
                  <li key={m.topicId} className="min-w-0">
                    <div className="flex justify-between gap-2 text-[13px]">
                      <span className="truncate">{m.title}</span>
                      <b style={{ color: scoreColor(m.mastery) }}>{m.mastery}</b>
                    </div>
                    <div className="h-1.5 rounded-full bg-card-2 mt-1 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${m.mastery}%`, background: scoreColor(m.mastery) }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="grid gap-4 min-w-0">
          <Panel title="Профиль">
            <dl className="grid gap-2 text-[14px]">
              <Item k="Дата рождения" v={d.profile?.birthDate ? fmtDate(new Date(d.profile.birthDate).getTime()) : "—"} />
              <Item k="Школа" v={d.profile?.school || "—"} />
              <Item k="Класс" v={d.profile?.grade || "—"} />
              <Item k="Предметы" v={subjectNames(d.profile?.subjects ?? ["*"])} />
              <Item k="Язык" v={d.profile?.uiLang === "ky" ? "Кыргызский" : "Русский"} />
              <Item k="Регистрация" v={fmtDate(d.account.createdAt, true)} />
              <Item k="Уроков начато" v={String(d.counts.lessons)} />
              <Item k="Слов в словаре" v={String(d.counts.vocab)} />
              <Item k="Записей об ошибках" v={String(d.counts.errors)} />
            </dl>
          </Panel>

          <Panel title="Устройства">
            <ul className="grid gap-2 text-[13px]">
              <li className="flex justify-between gap-2">
                <span>Основное устройство</span>
                <span className="text-muted">{ago(d.device?.lastSeenAt)}</span>
              </li>
              {d.tokens.map((t) => (
                <li key={t.id} className="flex justify-between gap-2">
                  <span className="truncate">{t.label || "Вход по паролю"}</span>
                  <span className="text-muted shrink-0">{ago(t.lastUsedAt)}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Управление">
            <div className="grid gap-2">
              <Button className="justify-start" onClick={() => setDialog("password")}><KeyRound size={16} /> Задать новый пароль</Button>
              <Button className="justify-start" onClick={() => setDialog("email")}><Mail size={16} /> Изменить email</Button>
              <Button className="justify-start" disabled={d.tokens.length === 0} onClick={() => setDialog("revoke")}><LogOut size={16} /> Выйти на других устройствах</Button>
              {d.account.disabled ? (
                <Button variant="success" className="justify-start" onClick={() => setDialog("block")}><Unlock size={16} /> Разблокировать</Button>
              ) : (
                <Button variant="danger" className="justify-start" onClick={() => setDialog("block")}><Lock size={16} /> Заблокировать</Button>
              )}
              <Button variant="danger" className="justify-start" onClick={() => setDialog("delete")}><Trash2 size={16} /> Удалить аккаунт и данные</Button>
            </div>
          </Panel>
        </div>
      </div>

      <Actions token={token} d={d} dialog={dialog} onClose={() => setDialog(null)} onDone={load} onDeleted={onBack} />
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted shrink-0">{k}</dt>
      <dd className="text-right min-w-0 break-words">{v}</dd>
    </div>
  );
}

function Actions({ token, d, dialog, onClose, onDone, onDeleted }: { token: string; d: Detail; dialog: Dialog; onClose: () => void; onDone: () => void; onDeleted: () => void }) {
  const toast = useToast();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setValue("");
    setError(null);
  }, [dialog]);

  const run = async (body: Record<string, unknown>, ok: string, after: () => void = onDone) => {
    setBusy(true);
    setError(null);
    try {
      await adminCall("/api/admin", token, "POST", "", { id: d.account.id, ...body });
      toast({ text: ok, kind: "success" });
      onClose();
      after();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const footer = (label: string, onClick: () => void, disabled = false, danger = false) => (
    <>
      {error && <Notice tone="warn">{error}</Notice>}
      <div className="flex gap-2 mt-2">
        <Button className="flex-1" onClick={onClose}>Отмена</Button>
        <Button className="flex-1" variant={danger ? "danger" : "primary"} disabled={busy || disabled} onClick={onClick}>{busy ? "…" : label}</Button>
      </div>
    </>
  );

  return (
    <>
      <Sheet open={dialog === "password"} onClose={onClose} title="Новый пароль ученика">
        <p className="text-[14px] text-muted mb-3">Сообщите новый пароль ученику лично. Входы на других устройствах будут завершены; основное устройство ученика останется в аккаунте.</p>
        <Field label="Новый пароль" hint="Не короче 8 символов">
          <input className="field" type="text" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="new-password" />
        </Field>
        {footer("Сохранить", () => run({ action: "setPassword", password: value }, "Пароль изменён"), value.length < 8)}
      </Sheet>

      <Sheet open={dialog === "email"} onClose={onClose} title="Изменить email">
        <p className="text-[14px] text-muted mb-3">Сейчас: {d.account.email}. Ученик будет входить с новым адресом.</p>
        <Field label="Новый email">
          <input className="field" type="email" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        </Field>
        {footer("Сохранить", () => run({ action: "changeEmail", email: value }, "Email изменён"), !value.includes("@"))}
      </Sheet>

      <Sheet open={dialog === "revoke"} onClose={onClose} title="Выйти на других устройствах">
        <p className="text-[14px] text-muted mb-3">Завершит все входы по паролю ({d.tokens.length}). Основное устройство ученика останется в аккаунте — чтобы закрыть доступ полностью, заблокируйте аккаунт.</p>
        {footer("Завершить", () => run({ action: "revokeTokens" }, "Входы завершены"))}
      </Sheet>

      <Sheet open={dialog === "block"} onClose={onClose} title={d.account.disabled ? "Разблокировать аккаунт" : "Заблокировать аккаунт"}>
        <p className="text-[14px] text-muted mb-3">
          {d.account.disabled
            ? "Ученик снова сможет входить и синхронизировать данные."
            : "Ученик не сможет войти и синхронизировать данные ни на одном устройстве. Данные сохранятся — блокировку можно снять в любой момент."}
        </p>
        {footer(d.account.disabled ? "Разблокировать" : "Заблокировать", () => run({ action: "setDisabled", disabled: !d.account.disabled }, d.account.disabled ? "Аккаунт разблокирован" : "Аккаунт заблокирован"), false, !d.account.disabled)}
      </Sheet>

      <Sheet open={dialog === "delete"} onClose={onClose} title="Удалить аккаунт">
        <p className="text-[14px] text-muted mb-3">Аккаунт и все данные ученика (расписание, учёба, тесты ОРТ, словарь) будут удалены с сервера без возможности восстановления. Если нужно только закрыть доступ — используйте блокировку.</p>
        <Field label={`Для подтверждения введите ${d.account.email}`}>
          <input className="field" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" />
        </Field>
        {footer("Удалить навсегда", () => run({ action: "deleteStudent", confirm: value }, "Аккаунт удалён", onDeleted), value.trim().toLowerCase() !== d.account.email, true)}
      </Sheet>
    </>
  );
}
