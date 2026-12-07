"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExamRunner } from "@/components/edu/ExamRunner";
import { assessmentById } from "@/lib/edu/catalog";
import { Empty } from "@/components/ui";

function Inner() {
  const sp = useSearchParams();
  const id = sp.get("id") ?? "";
  const def = assessmentById(id);
  if (!def)
    return (
      <div className="safe-top px-4">
        <Empty title="Тест не найден" text="Возможно, ссылка устарела." />
        <Link href="/study" className="block text-center text-accent font-semibold">
          К программе
        </Link>
      </div>
    );
  return <ExamRunner key={id} def={def} testOut={sp.get("testout") === "1"} />;
}

export default function ExamPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
