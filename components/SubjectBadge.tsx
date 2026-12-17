import { Calculator, Code2, GraduationCap, Target } from "lucide-react";
import type { StudySubjectId } from "@/lib/starter";
import { cn } from "./ui";

/** Значок предмета — одинаково выглядит на iPhone, Android и Windows (без флагов-эмодзи). */
const META: Record<StudySubjectId, { color: string; text?: string; Icon?: typeof Target }> = {
  ort: { color: "#10B981", Icon: GraduationCap },
  sat: { color: "#8B5CF6", Icon: Target },
  english: { color: "#22D3EE", text: "EN" },
  turkish: { color: "#EF4444", text: "TR" },
  chinese: { color: "#F59E0B", text: "中" },
  math: { color: "#A78BFA", Icon: Calculator },
  cpp: { color: "#6366F1", Icon: Code2 },
};

export function SubjectBadge({ id, size = 32, className }: { id: StudySubjectId; size?: number; className?: string }) {
  const m = META[id];
  return (
    <span
      className={cn("inline-flex items-center justify-center rounded-[10px] shrink-0 font-bold", className)}
      style={{ width: size, height: size, background: `${m.color}22`, color: m.color, fontSize: size * 0.4 }}
      aria-hidden
    >
      {m.Icon ? <m.Icon size={size * 0.55} /> : m.text}
    </span>
  );
}
