"use client";
/**
 * Текст учебной программы: формулы в $...$ (KaTeX), **жирный**, *курсив*, переносы строк.
 * HTML экранируется до разметки — контент не может внедрить теги.
 */
import katex from "katex";
import { memo, useMemo } from "react";
import { cn } from "@/components/ui";

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

function inlineMd(s: string): string {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\n/g, "<br/>");
}

const cache = new Map<string, string>();

export function richHtml(text: string): string {
  const hit = cache.get(text);
  if (hit !== undefined) return hit;
  let out = "";
  let buf = "";
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\\" && text[i + 1] === "$") {
      buf += "$";
      i += 2;
      continue;
    }
    if (ch === "$") {
      const end = findClose(text, i + 1);
      if (end > i + 1) {
        out += inlineMd(buf);
        buf = "";
        const tex = text.slice(i + 1, end);
        try {
          out += katex.renderToString(tex, { throwOnError: false, output: "html", strict: "ignore" });
        } catch {
          out += esc(tex);
        }
        i = end + 1;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  out += inlineMd(buf);
  if (cache.size > 3000) cache.clear();
  cache.set(text, out);
  return out;
}

function findClose(s: string, from: number): number {
  for (let j = from; j < s.length; j++) {
    if (s[j] === "\\") {
      j++;
      continue;
    }
    if (s[j] === "$") return j;
  }
  return -1;
}

export const Rich = memo(function Rich({ text, className, as = "span" }: { text: string; className?: string; as?: "span" | "div" | "p" }) {
  const html = useMemo(() => richHtml(text), [text]);
  const Tag = as;
  return <Tag className={cn("rich", className)} dangerouslySetInnerHTML={{ __html: html }} />;
});
