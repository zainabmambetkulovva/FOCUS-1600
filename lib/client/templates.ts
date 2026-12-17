"use client";
import { db } from "./db";
import { live, patch, put, putMany, remove } from "./store";
import { uuid } from "./device";
import { DEFAULT_TEMPLATES, templateItemsAsMinutes } from "../defaults";
import { getSettings, updateSettings } from "./actions";
import { hhmmToMin } from "../time";
import type { ScheduleItem, ScheduleTemplate } from "../types";

/** Изменения шаблона влияют только на будущие дни: прошлые планы хранят собственный снимок задач. */

export async function createTemplate(base?: ScheduleTemplate) {
  const templates = live(await db().scheduleTemplate.toArray());
  const tpl = await put("scheduleTemplate", {
    code: base ? `${base.code}2` : `M${templates.length + 1}`,
    name: base ? `${base.name} (копия)` : "Мой режим",
    description: base?.description ?? "",
    color: base?.color ?? "#F472B6",
    hasSchool: base?.hasSchool ?? false,
    hasWork: base?.hasWork ?? false,
    isWeekend: base?.isWeekend ?? false,
    sortOrder: Math.max(0, ...templates.map((t) => t.sortOrder)) + 1,
  });
  if (base) {
    const items = live(await db().scheduleItem.where("templateId").equals(base.id).toArray());
    await putMany(
      "scheduleItem",
      items.map((it) => ({
        templateId: tpl.id,
        title: it.title,
        startMin: it.startMin,
        endMin: it.endMin,
        category: it.category,
        notify: it.notify,
        sortOrder: it.sortOrder,
      })),
    );
  } else {
    await put("scheduleItem", { templateId: tpl.id, title: "Подъём", startMin: 420, endMin: 450, category: "wake", notify: true, sortOrder: 0 });
    await put("scheduleItem", { templateId: tpl.id, title: "Сон", startMin: 1320, endMin: 420, category: "sleep", notify: false, sortOrder: 1 });
  }
  return tpl;
}

export async function updateTemplate(id: string, changes: Partial<ScheduleTemplate>) {
  await patch("scheduleTemplate", id, changes);
}

export async function deleteTemplate(id: string) {
  const templates = live(await db().scheduleTemplate.toArray());
  if (templates.length <= 1) throw new Error("Нужен хотя бы один режим");
  const items = live(await db().scheduleItem.where("templateId").equals(id).toArray());
  await remove("scheduleItem", items.map((i) => i.id));
  await remove("scheduleTemplate", [id]);
  // Дни недели, назначенные на удалённый режим, переводим на первый оставшийся.
  const settings = await getSettings();
  if (settings) {
    const fallback = templates.find((t) => t.id !== id)!.id;
    const wm = { ...settings.weekdayModes };
    let changed = false;
    for (const k of Object.keys(wm)) {
      if (wm[k] === id) {
        wm[k] = fallback;
        changed = true;
      }
    }
    if (changed) await updateSettings({ weekdayModes: wm });
  }
}

export async function saveItem(item: Partial<ScheduleItem> & { templateId: string }) {
  if (item.id) {
    await patch("scheduleItem", item.id, item);
  } else {
    await put("scheduleItem", {
      templateId: item.templateId,
      title: item.title ?? "Новая задача",
      startMin: item.startMin ?? 600,
      endMin: item.endMin ?? 630,
      category: item.category ?? "personal",
      notify: item.notify ?? false,
      sortOrder: item.sortOrder ?? 500,
    });
  }
}

export async function deleteItem(id: string) {
  await remove("scheduleItem", [id]);
}

/** Восстановить стандартный набор пунктов для режима A–D. */
export async function resetTemplateToDefault(tpl: ScheduleTemplate) {
  const def = DEFAULT_TEMPLATES.find((t) => t.code === tpl.code);
  if (!def) throw new Error("Для этого режима нет стандартного варианта");
  const items = live(await db().scheduleItem.where("templateId").equals(tpl.id).toArray());
  await remove("scheduleItem", items.map((i) => i.id));
  await putMany(
    "scheduleItem",
    templateItemsAsMinutes(def).map((it) => ({ id: uuid(), templateId: tpl.id, ...it })),
  );
  await patch("scheduleTemplate", tpl.id, { name: def.name, description: def.description, hasSchool: def.hasSchool, hasWork: def.hasWork, isWeekend: def.isWeekend });
}

/**
 * Применить время подъёма и отбоя ко всем режимам: меняется начало пунктов «Подъём»
 * и границы «Сна». Время подъёма в выходном режиме (D) не трогаем, если он начинается позже.
 */
export async function applyWakeBedToTemplates(wake: string, bed: string, includeWeekend: boolean) {
  const w = hhmmToMin(wake);
  const b = hhmmToMin(bed);
  if (w === null || b === null) throw new Error("Неверное время");
  const templates = live(await db().scheduleTemplate.toArray());
  for (const t of templates) {
    if (t.isWeekend && !includeWeekend) continue;
    const items = live(await db().scheduleItem.where("templateId").equals(t.id).toArray());
    const sleep = items.find((i) => i.category === "sleep");
    const wakeItem = items.find((i) => i.category === "wake");
    const prep = items.find((i) => i.category === "sleep_prep");
    if (sleep) await patch("scheduleItem", sleep.id, { startMin: b, endMin: w });
    if (wakeItem) {
      const dur = (wakeItem.endMin - wakeItem.startMin + 1440) % 1440;
      await patch("scheduleItem", wakeItem.id, { startMin: w, endMin: (w + dur) % 1440 });
    }
    if (prep) await patch("scheduleItem", prep.id, { endMin: b });
  }
  await updateSettings({ wakeTime: wake, bedTime: bed });
}

/**
 * «Начать с чистого листа»: убирает пункты всех режимов дня, задачи шаблонов на сегодня и будущие дни
 * и пункты чек-листа. Прошлые дни, отметки, занятия и учебный прогресс не трогаются.
 */
export async function clearScheduleAndChecklist(today: string): Promise<{ items: number; tasks: number; habits: number }> {
  const items = live(await db().scheduleItem.toArray());
  const tasks = live(await db().dailyTask.toArray()).filter((t) => t.date >= today && t.source === "template");
  const habits = live(await db().habit.toArray());
  await remove("scheduleItem", items.map((i) => i.id));
  await remove("dailyTask", tasks.map((t) => t.id));
  await remove("habit", habits.map((h) => h.id));
  return { items: items.length, tasks: tasks.length, habits: habits.length };
}
