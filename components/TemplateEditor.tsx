"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AlertTriangle, Bell, BellOff, Copy, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button, Field, Sheet, Toggle, useToast, cn } from "./ui";
import { categoryColor } from "./Timeline";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { createTemplate, deleteItem, deleteTemplate, resetTemplateToDefault, saveItem, updateTemplate } from "@/lib/client/templates";
import { CATEGORIES, CATEGORY_META, DEFAULT_TEMPLATES } from "@/lib/defaults";
import { findOverlaps, byStart } from "@/lib/schedule";
import { hhmmToMin, minToHHMM, spanMinutes, crossesMidnight, dateKey } from "@/lib/time";
import { changeDayMode } from "@/lib/client/actions";
import type { ScheduleItem, ScheduleTemplate } from "@/lib/types";

const COLORS = ["#8B5CF6", "#6366F1", "#22D3EE", "#10B981", "#F59E0B", "#F472B6", "#EF4444", "#64748B"];

export function TemplateEditor({ templateId, onClose }: { templateId: string | null; onClose: () => void }) {
  const tpl = useLiveQuery(() => (templateId ? db().scheduleTemplate.get(templateId) : undefined), [templateId]);
  const items = useLiveQuery(
    async () => (templateId ? live(await db().scheduleItem.where("templateId").equals(templateId).toArray()).sort(byStart) : []),
    [templateId],
  );
  const [editing, setEditing] = useState<Partial<ScheduleItem> | null>(null);
  const toast = useToast();
  const overlaps = findOverlaps(items ?? []);
  const isDefault = !!tpl && DEFAULT_TEMPLATES.some((d) => d.code === tpl.code);

  return (
    <Sheet open={!!templateId} onClose={onClose} title={tpl ? `Режим ${tpl.code}` : "Режим"} full>
      {tpl && (
        <>
          <TemplateMeta tpl={tpl} />
          <div className="flex items-center justify-between mt-5 mb-2 px-1">
            <div className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">Пункты · {items?.length ?? 0}</div>
            <button className="text-accent font-semibold text-[14px] flex items-center gap-1" onClick={() => setEditing({ templateId: tpl.id, startMin: 600, endMin: 630, category: "personal", notify: true, title: "" })}>
              <Plus size={16} /> Добавить
            </button>
          </div>
          {overlaps.size > 0 && (
            <div className="flex items-center gap-2 text-warning text-[13px] mb-2 px-1">
              <AlertTriangle size={14} /> Есть пересекающиеся по времени пункты
            </div>
          )}
          <div className="rounded-2xl bg-card hairline divide-y divide-[var(--line)] overflow-hidden">
            {items?.map((it) => (
              <button key={it.id} onClick={() => setEditing(it)} className="w-full flex items-center gap-3 px-3.5 py-3 text-left active:bg-card-2">
                <span className="h-8 w-1 rounded-full shrink-0" style={{ background: categoryColor(it.category) }} />
                <div className="w-[92px] shrink-0 text-[13px] tabular text-muted">
                  {minToHHMM(it.startMin)}–{minToHHMM(it.endMin)}
                  {crossesMidnight(it.startMin, it.endMin) && <span className="text-accent"> +1</span>}
                </div>
                <div className={cn("flex-1 min-w-0 text-[15px] truncate", overlaps.has(it.id) && "text-warning")}>{it.title}</div>
                {it.notify ? <Bell size={14} className="text-accent shrink-0" /> : <BellOff size={14} className="text-faint shrink-0" />}
              </button>
            ))}
          </div>
          <p className="text-[12px] text-faint mt-2 px-1">Изменения применяются к будущим дням и не меняют историю прошлых дней. Сегодняшний план можно обновить кнопкой ниже (отмеченные задачи сохранятся).</p>

          <div className="grid gap-2 mt-6">
            <Button
              variant="primary"
              onClick={async () => {
                await changeDayMode(dateKey(Date.now()), tpl.id);
                toast({ text: "Сегодняшний план обновлён по этому режиму", kind: "success" });
              }}
            >
              Применить к сегодняшнему дню
            </Button>
            <Button
              onClick={async () => {
                await createTemplate(tpl);
                toast({ text: "Копия режима создана", kind: "success" });
              }}
            >
              <Copy size={16} /> Дублировать режим
            </Button>
            {isDefault && (
              <Button
                onClick={async () => {
                  await resetTemplateToDefault(tpl);
                  toast({ text: "Стандартный вариант восстановлен", kind: "success" });
                }}
              >
                <RotateCcw size={16} /> Восстановить стандартный
              </Button>
            )}
            <Button
              variant="danger"
              onClick={async () => {
                try {
                  await deleteTemplate(tpl.id);
                  onClose();
                } catch (e) {
                  toast({ text: (e as Error).message, kind: "error" });
                }
              }}
            >
              <Trash2 size={16} /> Удалить режим
            </Button>
          </div>
          <ItemEditor item={editing} onClose={() => setEditing(null)} />
        </>
      )}
    </Sheet>
  );
}

function TemplateMeta({ tpl }: { tpl: ScheduleTemplate }) {
  const [name, setName] = useState(tpl.name);
  const [code, setCode] = useState(tpl.code);
  const [desc, setDesc] = useState(tpl.description);
  return (
    <div>
      <div className="grid grid-cols-[80px_1fr] gap-3">
        <Field label="Код">
          <input className="field font-bold text-center" maxLength={3} value={code} onChange={(e) => setCode(e.target.value)} onBlur={() => code.trim() && updateTemplate(tpl.id, { code: code.trim() })} />
        </Field>
        <Field label="Название">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && updateTemplate(tpl.id, { name: name.trim() })} />
        </Field>
      </div>
      <Field label="Описание">
        <input className="field" value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={() => updateTemplate(tpl.id, { description: desc })} />
      </Field>
      <div className="flex gap-2 mb-4 px-1">
        {COLORS.map((c) => (
          <button key={c} aria-label={`Цвет ${c}`} onClick={() => updateTemplate(tpl.id, { color: c })} className={cn("h-8 w-8 rounded-full", tpl.color === c && "ring-2 ring-offset-2 ring-offset-[var(--bg-elev)] ring-white")} style={{ background: c }} />
        ))}
      </div>
      <div className="rounded-2xl bg-card hairline divide-y divide-[var(--line)]">
        {(
          [
            ["hasSchool", "Есть школа"],
            ["hasWork", "Есть работа"],
            ["isWeekend", "Выходной день"],
          ] as const
        ).map(([k, label]) => (
          <div key={k} className="flex items-center justify-between px-4 py-3">
            <span className="text-[15px]">{label}</span>
            <Toggle checked={tpl[k]} onChange={(v) => updateTemplate(tpl.id, { [k]: v })} label={label} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ItemEditor({ item, onClose }: { item: Partial<ScheduleItem> | null; onClose: () => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} title={item?.id ? "Изменить пункт" : "Новый пункт"}>
      {item && <ItemForm key={item.id ?? "new"} item={item} onClose={onClose} />}
    </Sheet>
  );
}

function ItemForm({ item, onClose }: { item: Partial<ScheduleItem>; onClose: () => void }) {
  const [title, setTitle] = useState(item.title ?? "");
  const [start, setStart] = useState(minToHHMM(item.startMin ?? 600));
  const [end, setEnd] = useState(minToHHMM(item.endMin ?? 630));
  const [category, setCategory] = useState(item.category ?? "personal");
  const [notify, setNotify] = useState(item.notify ?? true);
  const toast = useToast();
  const s = hhmmToMin(start);
  const e = hhmmToMin(end);
  return (
    <div>
      <Field label="Название">
        <input className="field" value={title} onChange={(ev) => setTitle(ev.target.value)} autoFocus={!item.id} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Начало">
          <input className="field tabular" type="time" value={start} onChange={(ev) => setStart(ev.target.value)} />
        </Field>
        <Field label="Конец" hint={s !== null && e !== null && crossesMidnight(s, e) ? "Заканчивается на следующий день" : undefined}>
          <input className="field tabular" type="time" value={end} onChange={(ev) => setEnd(ev.target.value)} />
        </Field>
      </div>
      {s !== null && e !== null && <div className="text-[13px] text-muted -mt-1 mb-3 px-1">Длительность: {spanMinutes(s, e)} мин</div>}
      <Field label="Категория">
        <select className="field" value={category} onChange={(ev) => setCategory(ev.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex items-center justify-between mb-5 px-1">
        <span>Уведомление</span>
        <Toggle checked={notify} onChange={setNotify} label="Уведомление" />
      </div>
      <div className="flex gap-2">
        {item.id && (
          <Button
            variant="danger"
            ariaLabel="Удалить"
            onClick={async () => {
              await deleteItem(item.id!);
              onClose();
            }}
          >
            <Trash2 size={18} />
          </Button>
        )}
        <Button
          variant="primary"
          className="flex-1"
          onClick={async () => {
            if (!title.trim() || s === null || e === null) {
              toast({ text: "Проверьте название и время", kind: "error" });
              return;
            }
            await saveItem({ ...item, templateId: item.templateId!, title: title.trim(), startMin: s, endMin: e, category, notify });
            onClose();
          }}
        >
          Сохранить
        </Button>
      </div>
    </div>
  );
}
