"use client";
import { useState } from "react";
import { BookOpen, Check, CornerUpRight, Play, RotateCcw, SkipForward, Trash2 } from "lucide-react";
import { urlFor } from "@/lib/notify-plan";
import { Button, Field, Sheet, Toggle, useToast } from "./ui";
import { categoryColor } from "./Timeline";
import { CATEGORIES, CATEGORY_META, isStudyCategory } from "@/lib/defaults";
import { hhmmToMin, minToHHMM, spanMinutes } from "@/lib/time";
import type { DailyTask, TaskCompletion } from "@/lib/types";
import {
  clearTaskStatus,
  deleteTask,
  postponeTask,
  realizeTask,
  setTaskStatus,
  startTaskSession,
  updateTask,
} from "@/lib/client/actions";
import { useRouter } from "next/navigation";

export function TaskSheet({
  task,
  completion,
  onClose,
}: {
  task: DailyTask | null;
  completion?: TaskCompletion;
  onClose: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const [mode, setMode] = useState<"actions" | "postpone" | "edit">("actions");
  const close = () => {
    setMode("actions");
    onClose();
  };
  if (!task) return <Sheet open={false} onClose={close}>{null}</Sheet>;

  const run = async (fn: (t: DailyTask) => Promise<unknown>, msg?: string) => {
    const real = await realizeTask(task);
    await fn(real);
    if (msg) toast({ text: msg, kind: "success" });
    close();
  };

  return (
    <Sheet open={!!task} onClose={close} title={task.title}>
      <div className="flex items-center gap-2 mb-5 text-[14px] text-muted tabular">
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: categoryColor(task.category) }} />
        {CATEGORY_META[task.category as keyof typeof CATEGORY_META]?.label ?? task.category} · {minToHHMM(task.startMin)}–{minToHHMM(task.endMin)} ·{" "}
        {spanMinutes(task.startMin, task.endMin)} мин
      </div>

      {mode === "actions" && (
        <div className="grid gap-2.5">
          {completion ? (
            <Button onClick={() => run(clearTaskStatus, "Отметка снята")}>
              <RotateCcw size={18} /> Снять отметку ({completion.status === "done" ? "выполнено" : completion.status === "skipped" ? "пропущено" : "перенесено"})
            </Button>
          ) : (
            <>
              <Button variant="primary" size="lg" onClick={() => run((t) => setTaskStatus(t, "done"), "Отлично! Задача выполнена")}>
                <Check size={20} /> Выполнено
              </Button>
              {isStudyCategory(task.category) && (
                <Button
                  onClick={() =>
                    run(async (t) => {
                      await startTaskSession(t);
                      router.push("/focus");
                    })
                  }
                >
                  <Play size={18} /> Начать занятие (таймер)
                </Button>
              )}
              {urlFor(task.category) !== "/" && (
                <Button onClick={() => router.push(urlFor(task.category))}>
                  <BookOpen size={18} /> Открыть программу
                </Button>
              )}
              <div className="grid grid-cols-2 gap-2.5">
                <Button onClick={() => run((t) => setTaskStatus(t, "skipped"), "Задача пропущена")}>
                  <SkipForward size={18} /> Пропустить
                </Button>
                <Button onClick={() => setMode("postpone")}>
                  <CornerUpRight size={18} /> Перенести
                </Button>
              </div>
            </>
          )}
          <Button variant="ghost" onClick={() => setMode("edit")}>
            Изменить задачу на этот день
          </Button>
        </div>
      )}

      {mode === "postpone" && (
        <div className="grid grid-cols-2 gap-2.5">
          {[15, 30, 60, 120].map((m) => (
            <Button key={m} onClick={() => run((t) => postponeTask(t, m), `Перенесено на ${m} мин`)}>
              +{m >= 60 ? `${m / 60} ч` : `${m} мин`}
            </Button>
          ))}
          <Button className="col-span-2" variant="primary" onClick={() => run((t) => postponeTask(t, "tomorrow"), "Перенесено на завтра")}>
            На завтра
          </Button>
        </div>
      )}

      {mode === "edit" && <EditTask task={task} onDone={close} />}
    </Sheet>
  );
}

function EditTask({ task, onDone }: { task: DailyTask; onDone: () => void }) {
  const [title, setTitle] = useState(task.title);
  const [start, setStart] = useState(minToHHMM(task.startMin));
  const [end, setEnd] = useState(minToHHMM(task.endMin));
  const [category, setCategory] = useState(task.category);
  const [notify, setNotify] = useState(task.notify);
  const toast = useToast();
  const save = async () => {
    const s = hhmmToMin(start);
    const e = hhmmToMin(end);
    if (s === null || e === null || !title.trim()) {
      toast({ text: "Проверьте название и время", kind: "error" });
      return;
    }
    const real = await realizeTask(task);
    await updateTask(real.id, { title: title.trim(), startMin: s, endMin: e, category, notify });
    toast({ text: "Сохранено только для этого дня", kind: "success" });
    onDone();
  };
  return (
    <div>
      <Field label="Название">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Начало">
          <input className="field tabular" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Конец">
          <input className="field tabular" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
      </div>
      <Field label="Категория">
        <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </select>
      </Field>
      <div className="flex items-center justify-between mb-4 px-1">
        <span className="text-[15px]">Уведомление</span>
        <Toggle checked={notify} onChange={setNotify} label="Уведомление" />
      </div>
      <div className="flex gap-2">
        <Button
          variant="danger"
          ariaLabel="Удалить задачу"
          onClick={async () => {
            const real = await realizeTask(task);
            await deleteTask(real.id);
            onDone();
          }}
        >
          <Trash2 size={18} />
        </Button>
        <Button variant="primary" className="flex-1" onClick={save}>
          Сохранить
        </Button>
      </div>
    </div>
  );
}
