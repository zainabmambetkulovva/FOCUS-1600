"use client";
import { useState } from "react";
import { Button, Field, Sheet, Toggle, useToast } from "./ui";
import { hhmmToMin } from "@/lib/time";
import { addManualTask } from "@/lib/client/actions";
import { SelectField, TimeField } from "@/components/pickers";
import { categoryOptions } from "@/components/categoryOptions";

export function AddTaskSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const [title, setTitle] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("18:30");
  const [category, setCategory] = useState("personal");
  const [notify, setNotify] = useState(true);
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Новая задача на день">
      <Field label="Название">
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Например, решить 10 задач SAT" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Начало">
          <TimeField title="Начало" value={start} onChange={setStart} />
        </Field>
        <Field label="Конец">
          <TimeField title="Конец" value={end} onChange={setEnd} />
        </Field>
      </div>
      <Field label="Категория">
        <SelectField title="Категория" value={category} onChange={setCategory} options={categoryOptions(category)} />
      </Field>
      <div className="flex items-center justify-between mb-4 px-1">
        <span>Напомнить</span>
        <Toggle checked={notify} onChange={setNotify} label="Напомнить" />
      </div>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        onClick={async () => {
          const s = hhmmToMin(start);
          const e = hhmmToMin(end);
          if (!title.trim() || s === null || e === null) {
            toast({ text: "Заполните название и время", kind: "error" });
            return;
          }
          await addManualTask(date, { title: title.trim(), startMin: s, endMin: e, category, notify });
          setTitle("");
          toast({ text: "Задача добавлена", kind: "success" });
          onClose();
        }}
      >
        Добавить
      </Button>
    </Sheet>
  );
}
