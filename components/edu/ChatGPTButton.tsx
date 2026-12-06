"use client";
import { Copy, ExternalLink } from "lucide-react";
import { Button, useToast } from "@/components/ui";

/**
 * «Проверить в ChatGPT»: открывает chatgpt.com в новой вкладке с готовым запросом (в вашем аккаунте, без API и оплаты из приложения).
 * Приложение не получает ответ ChatGPT и не выставляет оценку за вас. Запрос также копируется в буфер обмена.
 */
export function ChatGPTButton({ prompt, label = "Проверить в ChatGPT", className }: { prompt: string; label?: string; className?: string }) {
  const toast = useToast();
  const open = async () => {
    try {
      await navigator.clipboard?.writeText(prompt);
    } catch {
      /* буфер недоступен — запрос всё равно в ссылке */
    }
    const url = `https://chatgpt.com/?q=${encodeURIComponent(prompt.slice(0, 6000))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };
  return (
    <div className={className}>
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" onClick={open}>
          <ExternalLink size={15} /> {label}
        </Button>
        <Button
          size="sm"
          ariaLabel="Скопировать запрос"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              toast({ text: "Запрос скопирован", kind: "success" });
            } catch {
              toast({ text: "Не удалось скопировать", kind: "error" });
            }
          }}
        >
          <Copy size={15} />
        </Button>
      </div>
      <div className="text-[11px] text-faint mt-1.5 px-1">Откроется ChatGPT в вашем аккаунте. Приложение не видит ответ и не ставит оценку.</div>
    </div>
  );
}

export function checkPrompt(o: { task: string; answer: string; lang?: string; criteria?: string[] }) {
  const L = o.lang === "tr" ? "турецком" : o.lang === "zh" ? "китайском" : o.lang === "en" ? "английском" : "";
  return [
    `Я изучаю${L ? ` язык (ответ на ${L})` : ""}. Проверь мой ответ как преподаватель: найди ошибки, объясни их по-русски кратко, дай исправленный вариант и оценку по критериям.`,
    `Задание: ${o.task}`,
    o.criteria?.length ? `Критерии: ${o.criteria.join("; ")}` : "",
    `Мой ответ: ${o.answer || "(пусто)"}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}
