"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LessonPlayer } from "@/components/edu/LessonPlayer";
import { lessonById } from "@/lib/edu/catalog";
import { Empty } from "@/components/ui";
import Link from "next/link";

function Inner() {
  const id = useSearchParams().get("id") ?? "";
  const ref = lessonById(id);
  if (!ref)
    return (
      <div className="safe-top px-4">
        <Empty title="Урок не найден" text="Возможно, ссылка устарела." />
        <Link href="/study" className="block text-center text-accent font-semibold">
          К программе
        </Link>
      </div>
    );
  return <LessonPlayer key={id} lessonRef={ref} />;
}

export default function LessonPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
