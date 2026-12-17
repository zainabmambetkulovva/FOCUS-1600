"use client";
/**
 * Админ-панель контента ОРТ. Вход — только владелец (email и пароль проверяются на сервере).
 * Токен сессии (12 часов) хранится только в этой вкладке (sessionStorage). Все изменения проверяются на сервере по тем же схемам, что и seed.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Plus, Save, Upload } from "lucide-react";
import { Button, Card, Field, Pill, SectionTitle, Segmented, Toggle, cn } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Notice } from "@/components/ort/common";

type Entity = "summary" | "question" | "lesson" | "test" | "topic" | "section" | "subject" | "passage" | "asset";
interface Item { data: Record<string, unknown>; meta: { origin: string; editedAt: number | null } }

const KEY = "ort:admin-token";

async function call<T>(secret: string, method: "GET" | "POST", query: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/ort/admin${query}`, { method, headers: { "Content-Type": "application/json", "X-Admin-Token": secret }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `Ошибка ${res.status}`);
  return json as T;
}

const TEMPLATES: Record<Exclude<Entity, "summary" | "asset">, Record<string, unknown>> = {
  question: { id: "new-q-01", subjectId: "", sectionId: "", topicId: "", passageId: null, text: { ru: { stem: "", options: ["", "", "", ""], explanation: "" } }, correct: 0, difficulty: 2, source: "focus", sourceNote: "Авторское задание FOCUS 1600", published: false },
  lesson: {
    id: "l-new", topicId: "", titleRu: "", titleKy: "", starter: false, minutes: 30, sortOrder: 0, published: false,
    body: { ru: { goal: "", theory: "", concepts: [], rules: [], visuals: [], examples: [{ problem: "", steps: [""], answer: "" }], practice: [{ q: "", options: ["", ""], correct: 0, hint: "", explanation: "", difficulty: 2 }], mistakes: [], summary: [""] } },
  },
  test: { id: "test-new", kind: "topic", subjectId: null, titleRu: "", titleKy: "", descriptionRu: "", descriptionKy: "", parts: [{ titleRu: "", titleKy: "", topicIds: [], count: 10, minutes: null }], minutes: 20, passPct: 0, verified: false, year: null, sourceNote: "", published: false, sortOrder: 100 },
  topic: { id: "", subjectId: "", sectionId: "", titleRu: "", titleKy: "", descriptionRu: "", descriptionKy: "", prerequisites: [], sortOrder: 0, published: true },
  section: { id: "", subjectId: "", titleRu: "", titleKy: "", descriptionRu: "", descriptionKy: "", sortOrder: 0, published: true },
  subject: { id: "", kind: "subject", titleRu: "", titleKy: "", descriptionRu: "", descriptionKy: "", icon: "📘", color: "#8B5CF6", langs: ["ru", "ky"], sortOrder: 0, published: true },
  passage: { id: "", subjectId: "main", lang: "ru", title: "", text: "", source: "focus", sourceNote: "Авторский текст FOCUS 1600", published: true },
};

const TABS: { value: Entity; label: string }[] = [
  { value: "summary", label: "Сводка" }, { value: "question", label: "Задания" }, { value: "lesson", label: "Уроки" }, { value: "test", label: "Тесты" },
  { value: "topic", label: "Темы" }, { value: "section", label: "Разделы" }, { value: "subject", label: "Направления" }, { value: "passage", label: "Тексты" }, { value: "asset", label: "Изображения" },
];

export default function AdminPage() {
  const [secret, setSecret] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Entity>("summary");
  useEffect(() => {
    const s = sessionStorage.getItem(KEY);
    if (!s) return;
    call(s, "GET", "?entity=summary").then(
      () => {
        setSecret(s);
        setOk(true);
      },
      () => sessionStorage.removeItem(KEY),
    );
  }, []);

  const login = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ort/admin?login=1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }), cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !json.token) throw new Error(json.error ?? `Ошибка ${res.status}`);
      sessionStorage.setItem(KEY, json.token);
      setSecret(json.token);
      setPassword("");
      setOk(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await call(secret, "POST", "", { action: "logout" }).catch(() => undefined);
    sessionStorage.removeItem(KEY);
    setSecret("");
    setOk(false);
  };

  if (!ok)
    return (
      <div className="pb-10">
        <BackHeader title="Контент ОРТ" sub="Админ-панель" href="/ort" />
        <form className="px-4 mt-4 grid gap-1" onSubmit={(e) => { e.preventDefault(); void login(); }}>
          <Notice>Вход только для администратора. Админ-панель управляет учебным контентом — личных данных учеников здесь нет.</Notice>
          <div className="h-3" />
          <Field label="Email"><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></Field>
          <Field label="Пароль"><input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
          {error && <Notice tone="warn">{error}</Notice>}
          <Button type="submit" variant="primary" disabled={busy || !email || !password}>{busy ? "Проверка…" : "Войти"}</Button>
        </form>
      </div>
    );

  return (
    <div className="pb-16">
      <BackHeader title="Контент ОРТ" sub="Админ-панель" href="/ort" right={<Button size="sm" variant="ghost" onClick={logout}>Выйти</Button>} />
      <div className="px-4 mt-3">
        <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">
          {TABS.map((x) => (
            <button key={x.value} onClick={() => setTab(x.value)} className={cn("h-8 px-3 rounded-full text-[13px] font-semibold hairline shrink-0", tab === x.value ? "bg-accent-soft text-accent border-accent/40" : "bg-card text-muted")}>{x.label}</button>
          ))}
        </div>
        {tab === "summary" ? <Summary secret={secret} /> : tab === "asset" ? <Assets secret={secret} /> : <EntityList key={tab} entity={tab} secret={secret} />}
      </div>
    </div>
  );
}

function Summary({ secret }: { secret: string }) {
  const [data, setData] = useState<{ sections: Record<string, number>; tests: { id: string; titleRu: string; need: number; verified: boolean; year: number | null }[] } | null>(null);
  useEffect(() => {
    call<typeof data>(secret, "GET", "?entity=summary").then(setData, () => undefined);
  }, [secret]);
  if (!data) return null;
  return (
    <div className="grid gap-3 mt-2">
      <Notice tone="warn">Перед использованием пробного экзамена как официального сверьте число заданий и время с брошюрой ЦООМО текущего года и отметьте «verified: true» в конфигурации теста. Не выдавайте параметры прошлых лет за параметры 2027 года.</Notice>
      <SectionTitle>Опубликованные задания по разделам</SectionTitle>
      <Card className="p-3 -mt-1 grid gap-1 text-[13px]">
        {Object.entries(data.sections).sort().map(([k, v]) => <div key={k} className="flex justify-between"><span className="font-mono">{k}</span><span className="font-semibold">{v}</span></div>)}
      </Card>
      <SectionTitle>Тесты: сколько заданий нужно</SectionTitle>
      <Card className="p-3 -mt-1 grid gap-1 text-[13px]">
        {data.tests.map((x) => <div key={x.id} className="flex justify-between gap-2"><span className="truncate">{x.titleRu}</span><span className="shrink-0">{x.need} {x.verified ? "✓" : ""}</span></div>)}
      </Card>
    </div>
  );
}

function EntityList({ entity, secret }: { entity: Exclude<Entity, "summary" | "asset">; secret: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => call<{ items: Item[] }>(secret, "GET", `?entity=${entity}`).then((r) => setItems(r.items), (e: Error) => setError(e.message)), [secret, entity]);
  useEffect(() => {
    void load();
  }, [load]);
  const shown = useMemo(() => (items ?? []).filter((x) => !q || JSON.stringify(x.data).toLowerCase().includes(q.toLowerCase())).slice(0, 200), [items, q]);

  if (editing) return <Editor entity={entity} secret={secret} initial={editing} onDone={() => { setEditing(null); void load(); }} />;
  return (
    <div className="grid gap-2 mt-2">
      <div className="flex gap-2">
        <input className="field flex-1" placeholder="Поиск по id и тексту" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button variant="primary" onClick={() => setEditing(structuredClone(TEMPLATES[entity]))}><Plus size={16} /> Новый</Button>
      </div>
      {error && <Notice tone="warn">{error}</Notice>}
      <div className="text-[12px] text-faint px-1">{items ? `${items.length} записей${shown.length < (items?.length ?? 0) ? `, показано ${shown.length}` : ""}` : "Загрузка…"}</div>
      {shown.map((x) => {
        const d = x.data;
        const title = (d.titleRu as string) || ((d.text as Record<string, { stem: string }>)?.ru?.stem ?? (d.text as Record<string, { stem: string }>)?.ky?.stem ?? (d.text as Record<string, { stem: string }>)?.en?.stem ?? (typeof d.text === "string" ? (d.text as string) : "")) || "";
        return (
          <Card key={d.id as string} className="p-3">
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0" onClick={() => setEditing(structuredClone(d))}>
                <div className="font-mono text-[12px] text-muted">{d.id as string}</div>
                <div className="text-[14px] line-clamp-2">{title}</div>
                <div className="flex gap-1.5 mt-1 flex-wrap">
                  <Pill color={x.meta.origin === "admin" ? "#22D3EE" : "#8B5CF6"}>{x.meta.origin === "admin" ? "админ" : "seed"}</Pill>
                  {x.meta.editedAt && <Pill color="#F59E0B">изменено</Pill>}
                  {entity === "test" && <Pill color={d.verified ? "#10B981" : "#F59E0B"}>{d.verified ? "подтверждено" : "не подтверждено"}</Pill>}
                  {entity === "question" && <Pill color={d.source === "official" ? "#10B981" : "#8A8FA3"}>{d.source === "official" ? "официальное" : "FOCUS"}</Pill>}
                </div>
              </div>
              <button
                aria-label={d.published ? "Скрыть" : "Опубликовать"}
                className={cn("h-9 w-9 rounded-full flex items-center justify-center shrink-0", d.published ? "bg-success/15 text-success" : "bg-card-2 text-muted")}
                onClick={async () => {
                  try {
                    await call(secret, "POST", "", { action: "publish", entity, id: d.id, published: !d.published });
                    void load();
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                {d.published ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function Editor({ entity, secret, initial, onDone }: { entity: Exclude<Entity, "summary" | "asset">; secret: string; initial: Record<string, unknown>; onDone: () => void }) {
  const [mode, setMode] = useState<"form" | "json">(entity === "question" ? "form" : "json");
  const [obj, setObj] = useState(initial);
  const [json, setJson] = useState(() => JSON.stringify(initial, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError(null);
    let data: unknown = obj;
    if (mode === "json") {
      try {
        data = JSON.parse(json);
      } catch {
        setError("JSON содержит синтаксическую ошибку");
        return;
      }
    }
    setBusy(true);
    try {
      await call(secret, "POST", "", { action: "save", entity, data });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3 mt-2">
      {entity === "question" && (
        <Segmented value={mode} onChange={(m) => { if (m === "json") setJson(JSON.stringify(obj, null, 2)); else { try { setObj(JSON.parse(json)); } catch { /* оставляем форму */ } } setMode(m); }} options={[{ value: "form", label: "Форма" }, { value: "json", label: "JSON" }]} />
      )}
      {mode === "json" ? (
        <>
          <div className="text-[12px] text-faint px-1">Формат — как в lib/ort/types.ts. Тексты: **жирный**, формулы в $…$. Сервер проверит схему и связи перед сохранением.</div>
          <textarea className="field font-mono text-[12px] min-h-[60dvh]" value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} />
        </>
      ) : (
        <QuestionForm value={obj} onChange={setObj} />
      )}
      {error && <Notice tone="warn">{error}</Notice>}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onDone}>Отмена</Button>
        <Button variant="primary" className="flex-1" onClick={save} disabled={busy}><Save size={16} /> Сохранить</Button>
      </div>
    </div>
  );
}

type QText = { stem: string; options: string[]; explanation: string };

function QuestionForm({ value, onChange }: { value: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void }) {
  const text = (value.text ?? {}) as Partial<Record<"ru" | "ky" | "en", QText>>;
  const [lang, setLang] = useState<"ru" | "ky" | "en">((Object.keys(text)[0] as "ru") ?? "ru");
  const cur = text[lang];
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  const setText = (patch: Partial<QText> | null) => {
    const next = { ...text };
    if (patch === null) delete next[lang];
    else next[lang] = { stem: "", options: ["", "", "", ""], explanation: "", ...cur, ...patch };
    set("text", next);
  };
  return (
    <Card className="p-4">
      <Field label="id (латиница, цифры, - и _)"><input className="field font-mono" value={value.id as string} onChange={(e) => set("id", e.target.value)} /></Field>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Направление"><input className="field font-mono" value={value.subjectId as string} onChange={(e) => set("subjectId", e.target.value)} /></Field>
        <Field label="Раздел"><input className="field font-mono" value={value.sectionId as string} onChange={(e) => set("sectionId", e.target.value)} /></Field>
        <Field label="Тема"><input className="field font-mono" value={value.topicId as string} onChange={(e) => set("topicId", e.target.value)} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Сложность (1–3)"><input className="field" type="number" min={1} max={3} value={value.difficulty as number} onChange={(e) => set("difficulty", Number(e.target.value))} /></Field>
        <Field label="Текст (id, необязательно)"><input className="field font-mono" value={(value.passageId as string) ?? ""} onChange={(e) => set("passageId", e.target.value || null)} /></Field>
      </div>
      <Field label="Источник">
        <Segmented value={(value.source as "focus") ?? "focus"} onChange={(v) => set("source", v)} options={[{ value: "focus", label: "Авторское FOCUS" }, { value: "official", label: "Официальный материал" }]} />
      </Field>
      <Field label="Примечание об источнике" hint="Для официального материала укажите название и год издания ЦООМО. Не копируйте пособия целиком."><input className="field" value={value.sourceNote as string} onChange={(e) => set("sourceNote", e.target.value)} /></Field>
      <div className="flex items-center justify-between mb-3"><span className="text-[14px]">Опубликовано</span><Toggle checked={!!value.published} onChange={(v) => set("published", v)} /></div>
      <Segmented value={lang} onChange={setLang} options={[{ value: "ru", label: `RU${text.ru ? " ✓" : ""}` }, { value: "ky", label: `KY${text.ky ? " ✓" : ""}` }, { value: "en", label: `EN${text.en ? " ✓" : ""}` }]} />
      {cur ? (
        <div className="mt-3">
          <Field label="Условие"><textarea className="field min-h-28" value={cur.stem} onChange={(e) => setText({ stem: e.target.value })} /></Field>
          <div className="text-[13px] text-muted mb-1.5 px-1">Варианты (отметьте верный — номер общий для всех языков)</div>
          {cur.options.map((o, i) => (
            <div key={i} className="flex gap-2 mb-2 items-center">
              <input type="radio" name="correct" checked={value.correct === i} onChange={() => set("correct", i)} aria-label={`Верный ответ ${i + 1}`} />
              <input className="field flex-1" value={o} onChange={(e) => setText({ options: cur.options.map((x, j) => (j === i ? e.target.value : x)) })} />
            </div>
          ))}
          <div className="flex gap-2 mb-3">
            <Button size="sm" disabled={cur.options.length >= 6} onClick={() => setText({ options: [...cur.options, ""] })}>+ вариант</Button>
            <Button size="sm" disabled={cur.options.length <= 2} onClick={() => setText({ options: cur.options.slice(0, -1) })}>− вариант</Button>
          </div>
          <Field label="Объяснение (показывается после завершения теста)"><textarea className="field min-h-24" value={cur.explanation} onChange={(e) => setText({ explanation: e.target.value })} /></Field>
          <Button size="sm" variant="danger" onClick={() => setText(null)}>Удалить язык {lang.toUpperCase()}</Button>
        </div>
      ) : (
        <Button className="mt-3" onClick={() => setText({})}>Добавить формулировку {lang.toUpperCase()}</Button>
      )}
    </Card>
  );
}

function Assets({ secret }: { secret: string }) {
  const [items, setItems] = useState<{ id: string; mime: string; size: number; caption: string }[]>([]);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => call<{ items: typeof items }>(secret, "GET", "?entity=asset").then((r) => setItems(r.items), (e: Error) => setError(e.message)), [secret]);
  useEffect(() => {
    void load();
  }, [load]);
  const upload = async (file: File) => {
    setError(null);
    if (file.size > 1_000_000) return setError("Файл больше 1 МБ");
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    try {
      await call(secret, "POST", "", { action: "upload", data: { base64: btoa(bin), caption } });
      setCaption("");
      void load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="grid gap-3 mt-2">
      <Notice>Изображения и схемы для уроков: PNG, JPEG, WebP, GIF до 1 МБ. В уроке: {"{ \"type\": \"image\", \"assetId\": \"img-…\", \"caption\": \"…\" }"} в списке visuals.</Notice>
      <Field label="Подпись"><input className="field" value={caption} onChange={(e) => setCaption(e.target.value)} /></Field>
      <label className="h-11 rounded-2xl bg-card-2 hairline flex items-center justify-center gap-2 font-semibold text-[15px] cursor-pointer">
        <Upload size={16} /> Загрузить изображение
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {error && <Notice tone="warn">{error}</Notice>}
      <div className="grid grid-cols-2 gap-2">
        {items.map((a) => (
          <Card key={a.id} className="p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/ort/asset?id=${a.id}`} alt={a.caption} className="rounded-xl w-full aspect-video object-contain bg-card-2" />
            <div className="font-mono text-[11px] mt-1">{a.id}</div>
            <div className="text-[11px] text-muted truncate">{a.caption || "—"} · {Math.round(a.size / 1024)} КБ</div>
            <button className="text-[12px] text-danger mt-1" onClick={async () => { try { await call(secret, "POST", "", { action: "delete", entity: "asset", id: a.id }); void load(); } catch (e) { setError((e as Error).message); } }}>Удалить</button>
          </Card>
        ))}
      </div>
    </div>
  );
}
