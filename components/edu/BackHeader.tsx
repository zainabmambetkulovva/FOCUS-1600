"use client";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

export function BackHeader({ title, href = "/study", sub, right }: { title: string; href?: string; sub?: string; right?: ReactNode }) {
  return (
    <header className="hero safe-top sticky top-0 z-30 px-4 pt-2 pb-5 rounded-b-[36px] flex items-center gap-3 shadow-[0_14px_34px_-18px_rgba(40,30,200,0.7)]">
      <Link href={href} className="h-11 w-11 rounded-[16px] bg-white/20 flex items-center justify-center shrink-0 mt-2" aria-label="Назад">
        <ChevronLeft size={18} />
      </Link>
      <div className="min-w-0 flex-1 pt-2">
        {sub && <div className="text-[11px] text-white/80 font-semibold uppercase tracking-[0.08em]">{sub}</div>}
        <h1 className="text-[24px] font-extrabold tracking-tight leading-tight truncate">{title}</h1>
      </div>
      {right}
    </header>
  );
}
