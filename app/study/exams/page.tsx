"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Check } from "lucide-react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Card, Empty, SectionTitle, cn } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { SUBJECTS, assessmentById, subjectAssessments } from "@/lib/edu/catalog";
import { subjectTitle } from "@/lib/client/edu";
import { formatDateShort } from "@/lib/time";

export default function ExamsPage() {
  const attempts = useLiveQuery(async () => live(await db().assessmentAttempt.toArray()).sort((a, b) => b.finishedAt - a.finishedAt), []);
  if (!attempts) return null;
  return (
    <div className="pb-8">
      <BackHeader title="Тесты" sub="Диагностика · контрольные · история" />
      <div className="px-4">
        {SUBJECTS.map((s) => {
          const main = subjectAssessments(s.id).filter((a) => a.kind !== "weekly");
          return (
            <div key={s.id}>
              <SectionTitle>
                <span className="inline-flex items-center gap-2"><SubjectIcon icon={s.icon} size={22} />{s.titleRu}</span>
              </SectionTitle>
              <Card className="divide-y divide-[var(--line)]">
                {main.map((a) => {
                  const last = attempts.find((x) => x.assessmentId === a.id);
                  return (
                    <Link key={a.id} href={`/study/exam?id=${a.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-card-2">
                      <div className="flex-1 min-w-0">
                        <div className="text-[14px] font-medium truncate">{a.title}</div>
                        <div className="text-[11px] text-muted">{last ? `${formatDateShort(last.date)} · ${last.total ? `${last.scorePct}%` : "открытые"}` : "не пройден"}</div>
                      </div>
                      {last?.passed && a.passPct > 0 && <Check size={16} className="text-success" />}
                    </Link>
                  );
                })}
              </Card>
            </div>
          );
        })}
        <SectionTitle>История попыток</SectionTitle>
        {attempts.length === 0 ? (
          <Empty title="Попыток пока нет" text="Здесь появятся все мини-тесты, контрольные и диагностики с результатами." />
        ) : (
          <Card className="divide-y divide-[var(--line)]">
            {attempts.slice(0, 200).map((a) => {
              const def = assessmentById(a.assessmentId);
              const title = def?.title ?? (a.assessmentId === "tr-initial-written" ? "Начальная письменная диагностика (до приложения)" : a.assessmentId);
              return (
                <div key={a.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-[14px] font-medium truncate">{title}</div>
                    <div className="text-[11px] text-muted">
                      {formatDateShort(a.date)} · {subjectTitle(a.subject)}
                      {a.durationSec ? ` · ${Math.max(1, Math.round(a.durationSec / 60))} мин` : ""}
                    </div>
                  </div>
                  <div className={cn("tabular font-semibold text-[14px]", a.total === 0 ? "text-faint" : a.passed ? "text-success" : def && def.passPct > 0 ? "text-danger" : "")}>
                    {a.total ? `${a.correct}/${a.total}` : "—"}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
        <p className="text-[11px] text-faint mt-3 px-1">Внутренние тесты приложения не являются официальными экзаменами (CEFR, TYS, HSK, SAT).</p>
      </div>
    </div>
  );
}
