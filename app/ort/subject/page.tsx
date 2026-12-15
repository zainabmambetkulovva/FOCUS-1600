"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, ChevronRight, ClipboardCheck } from "lucide-react";
import { Card, Pill, SectionTitle } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { MasteryBar, Notice, useCatalog, useLang, useMastery } from "@/components/ort/common";
import { tr } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";

export default function Page() {
  return (
    <Suspense>
      <SubjectPage />
    </Suspense>
  );
}

const KIND_ORDER = ["mini_diagnostic", "diagnostic", "subject", "mock_main", "mock_state", "mock_subject"];

function SubjectPage() {
  const id = useSearchParams().get("id") ?? "";
  const lang = useLang();
  const mastery = useMastery();
  const { catalog, loading } = useCatalog();
  const subject = catalog?.subjects.find((s) => s.id === id);
  if (!catalog) return <div><BackHeader title={t(lang, "ort")} href="/ort" /><div className="px-5 mt-4 text-muted">{loading ? t(lang, "loading") : t(lang, "needInternet")}</div></div>;
  if (!subject) return <div><BackHeader title={t(lang, "ort")} href="/ort" /><div className="px-5 mt-4 text-muted">{lang === "ky" ? "Багыт табылган жок" : "Направление не найдено"}</div></div>;
  const sections = catalog.sections.filter((s) => s.subjectId === id);
  const tests = catalog.tests.filter((x) => x.subjectId === id || (id === "main" && x.kind === "diagnostic")).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  const lessonsByTopic = new Map<string, typeof catalog.lessons>();
  for (const l of catalog.lessons) lessonsByTopic.set(l.topicId, [...(lessonsByTopic.get(l.topicId) ?? []), l]);

  return (
    <div className="pb-8">
      <BackHeader title={tr(lang, subject)} sub={`${subject.icon} ${t(lang, "ort")}`} href="/ort" />
      <div className="px-4 mt-3">
        {(lang === "ky" ? subject.descriptionKy : subject.descriptionRu) && <p className="text-[14px] text-muted px-1">{lang === "ky" ? subject.descriptionKy : subject.descriptionRu}</p>}

        <SectionTitle>{t(lang, "tests")}</SectionTitle>
        <div className="grid grid-cols-1 gap-2 -mt-1">
          {tests.map((x) => (
            <Link key={x.id} href={`/ort/test?id=${x.id}`}>
              <Card className="p-3.5 flex items-center gap-3">
                <ClipboardCheck size={20} className="text-accent shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-semibold truncate">{tr(lang, x)}</div>
                  <div className="text-[12px] text-muted">{x.count} {t(lang, "questions")}{x.minutes ? ` · ${x.minutes} ${t(lang, "min")}` : ""}</div>
                </div>
                {x.kind.startsWith("mock") && !x.verified && <Pill color="#F59E0B">!</Pill>}
                <ChevronRight size={16} className="text-muted" />
              </Card>
            </Link>
          ))}
        </div>

        {sections.map((sec) => {
          const topics = catalog.topics.filter((x) => x.sectionId === sec.id);
          return (
            <div key={sec.id}>
              <SectionTitle action={<Link href={`/ort/test?id=section-${sec.id}`} className="text-[13px] text-accent font-semibold">{t(lang, "sectionTest")}</Link>}>{tr(lang, sec)}</SectionTitle>
              <Card className="p-1 -mt-1">
                {topics.map((tp) => {
                  const ls = lessonsByTopic.get(tp.id) ?? [];
                  return (
                    <Link key={tp.id} href={`/ort/topic?id=${tp.id}`} className="block p-3 rounded-2xl active:bg-card-2">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 min-w-0 text-[15px] font-medium truncate">{tr(lang, tp)}</div>
                        {!!ls.length && <BookOpen size={15} className="text-accent shrink-0" />}
                        <span className="text-[11px] text-faint shrink-0">{tp.bank}</span>
                      </div>
                      <MasteryBar className="mt-2" lang={lang} m={mastery?.get(tp.id)} />
                    </Link>
                  );
                })}
              </Card>
            </div>
          );
        })}
        <div className="mt-4">
          <Notice>{lang === "ky" ? "Сандар — темадагы банктын тапшырмалары. Банк админ-панелде толукталат." : "Число справа — заданий по теме в банке. Банк пополняется в админ-панели."}</Notice>
        </div>
      </div>
    </div>
  );
}
