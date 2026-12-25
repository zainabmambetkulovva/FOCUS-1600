"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, ChevronRight, ClipboardCheck, RotateCcw, Sparkles } from "lucide-react";
import { Card, Pill } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { MasteryBar, Notice, useCatalog, useLang, useMastery, useProfile } from "@/components/ort/common";
import { routeFor } from "@/components/ort/plan";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { tr } from "@/lib/client/ort";
import { useNow } from "@/lib/client/hooks";
import { t } from "@/lib/ort/i18n";

const KIND_LABEL = {
  diagnostic: ["Диагностика", "Диагностика"],
  review: ["Повторение", "Кайталоо"],
  learn: ["Изучить", "Үйрөнүү"],
  practice: ["Закрепить", "Бекемдөө"],
  start: ["Новая тема", "Жаңы тема"],
} as const;

export default function RoutePage() {
  const lang = useLang();
  const profile = useProfile();
  const mastery = useMastery();
  const { catalog, loading } = useCatalog();
  const now = useNow(60_000);
  const diagDone = useLiveQuery(async () => live(await db().ortAttempt.toArray()).some((a) => a.testId === "diag-main" && a.status === "finished"), []);
  const steps = catalog && mastery && now && diagDone !== undefined ? routeFor(catalog, profile, mastery, diagDone, now, 30) : null;
  const topicById = new Map(catalog?.topics.map((x) => [x.id, x]));
  const subjectById = new Map(catalog?.subjects.map((x) => [x.id, x]));

  return (
    <div className="pb-8">
      <BackHeader title={t(lang, "route")} sub={t(lang, "ort")} href="/ort" />
      <div className="px-4 mt-3 grid gap-2">
        <Notice>{lang === "ky" ? "Тартип: мөөнөтү келген кайталоолор → алсыз темалар (базалык темалардан баштап) → өздөштүрүлүп жаткан темалар → жаңы темалар. Маршрут ар бир жооптон кийин жаңыланат." : "Порядок: повторения по сроку → слабые темы (начиная с базовых) → темы в процессе → новые темы. Маршрут обновляется после каждого ответа."}</Notice>
        {!catalog && <div className="text-muted px-1">{loading ? t(lang, "loading") : t(lang, "needInternet")}</div>}
        {steps?.map((s, i) => {
          const tp = s.topicId ? topicById.get(s.topicId) : null;
          const sub = tp ? subjectById.get(tp.subjectId) : null;
          const Icon = s.kind === "diagnostic" ? Sparkles : s.kind === "review" ? RotateCcw : s.lessonId ? BookOpen : ClipboardCheck;
          const href = s.kind === "diagnostic" ? "/ort/test?id=diag-main" : s.kind === "review" || !s.lessonId ? `/ort/test?id=${s.testId}` : `/ort/lesson?id=${s.lessonId}`;
          return (
            <Card key={i} className="p-3.5">
              <Link href={href} className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0"><Icon size={18} /></div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Pill color="#5B52FF">{KIND_LABEL[s.kind][lang === "ky" ? 1 : 0]}</Pill>
                    {sub && <span className="text-[12px] text-muted inline-flex items-center gap-1.5"><SubjectIcon icon={sub.icon} size={18} />{tr(lang, sub)}</span>}
                  </div>
                  <div className="text-[15px] font-semibold mt-1">{tp ? tr(lang, tp) : t(lang, "diagnostic")}</div>
                  <div className="text-[12px] text-muted mt-0.5">{s.reason[lang]}</div>
                  {tp && <MasteryBar className="mt-2" lang={lang} m={mastery?.get(tp.id)} />}
                </div>
                <ChevronRight size={16} className="text-muted mt-2" />
              </Link>
              {tp && (
                <div className="flex gap-3 mt-2 pl-12 text-[13px] font-semibold">
                  {s.lessonId && <Link className="text-accent" href={`/ort/lesson?id=${s.lessonId}`}>{t(lang, "lesson")}</Link>}
                  <Link className="text-accent" href={`/ort/test?id=topic-${tp.id}`}>{t(lang, "topicTest")}</Link>
                  <Link className="text-muted" href={`/ort/topic?id=${tp.id}`}>{lang === "ky" ? "Тема" : "Тема"}</Link>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
