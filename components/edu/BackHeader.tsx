"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function BackHeader({ title, href = "/study", sub, right }: { title: string; href?: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="safe-top px-4 pt-2 flex items-center gap-2">
      <Link href={href} className="h-9 w-9 rounded-full bg-card hairline flex items-center justify-center shrink-0" aria-label="Назад">
        <ChevronLeft size={18} />
      </Link>
      <div className="min-w-0 flex-1">
        {sub && <div className="text-[11px] text-muted uppercase tracking-[0.08em]">{sub}</div>}
        <h1 className="text-[26px] font-bold tracking-tight leading-tight truncate">{title}</h1>
      </div>
      {right}
    </header>
  );
}
