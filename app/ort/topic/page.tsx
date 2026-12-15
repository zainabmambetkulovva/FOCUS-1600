"use client";
import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BookOpen, ChevronRight, ClipboardCheck, Link2 } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, Pill, SectionTitle } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { MasteryBar, Notice, useCatalog, useLang, useMastery } from "@/components/ort/common";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { tr } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";

export default function Page() {
  return (
    <Suspense>
      <TopicPage />
    </Suspense>
  );
}

function TopicPage() {
  const id = useSearchParams().get("id") ?? "";
  const lang = useLang();
  const mastery = useMastery();
  const { catalog, loading } = useCatalog();
  const history = useLiveQuery(async () => {
    const atts = live(await db().ortAttempt.toArray()).filter((a) => a.status === "finished" && a.review?.some((r) => r.topicId === id));
    return atts.map((a) => {
      const items = a.review!.filter((r) => r.topicId === id);
      return { id: a.id, at: a.finishedAt ?? a.startedAt, ok: items.filter((r) => r.ok).length, n: items.length };
    }).sort((a, b) => b.at - a.at);
  }, [id]);
  const topic = catalog?.topics.find((x) => x.id === id);
  if (!catalog || !topic) return <div><BackHeader title={t(lang, "ort")} href="/ort" /><div className="px-5 mt-4 text-muted">{loading ? t(lang, "loading") : catalog ? (lang === "ky" ? "Тема табылган жок" : "Тема не найдена") : t(lang, "needInternet")}</div></div>;
  const section = catalog.sections.find((s) => s.id === topic.sectionId);
  const lessons = catalog.lessons.filter((l) => l.topicId === id);
  const prereq = topic.prerequisites.map((p) => catalog.topics.find((x) => x.id === p)).filter(Boolean);
  const m = mastery?.get(id);

  return (
    <div className="pb-8">
      <BackHeader title={tr(lang, topic)} sub={section ? tr(lang, section) : ""} href={`/ort/subject?id=${topic.subjectId}`} />
      <div className="px-4 mt-3 grid grid-cols-1 gap-3">
        <Card className="p-4">
          <div className="text-[13px] text-muted mb-2">{t(lang, "mastery")}</div>
          <MasteryBar lang={lang} m={m} />
          {m && m.status !== "untested" && (
            <div className="text-[12px] text-muted mt-2">
              {lang === "ky" ? `${m.evidence} жооп боюнча` : `по ${m.evidence} ответам`}
              {m.nextReviewAt ? ` · ${lang === "ky" ? "кайталоо" : "повторение"} ${new Date(m.nextReviewAt).toLocaleDateString(lang === "ky" ? "ky-KG" : "ru-RU")}` : ""}
            </div>
          )}
          {(lang === "ky" ? topic.descriptionKy : topic.descriptionRu) && <p className="text-[14px] mt-3">{lang === "ky" ? topic.descriptionKy : topic.descriptionRu}</p>}
        </Card>

        {!!prereq.length && (
          <Card className="p-4">
            <div className="text-[13px] text-muted flex items-center gap-1.5"><Link2 size={14} /> {lang === "ky" ? "Алдын ала керектүү темалар" : "Сначала нужны темы"}</div>
            {prereq.map((p) => (
              <Link key={p!.id} href={`/ort/topic?id=${p!.id}`} className="flex items-center justify-between mt-2 text-[15px]">
                {tr(lang, p!)} <ChevronRight size={16} className="text-muted" />
              </Link>
            ))}
          </Card>
        )}

        <SectionTitle>{t(lang, "lessons")}</SectionTitle>
        <div className="-mt-1 grid gap-2">
          {!lessons.length && <Notice>{t(lang, "noLesson")}</Notice>}
          {lessons.map((l) => (
            <Link key={l.id} href={`/ort/lesson?id=${l.id}`}>
              <Card className="p-3.5 flex items-center gap-3">
                <BookOpen size={20} className="text-accent shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-semibold">{tr(lang, l)}</div>
                  <div className="text-[12px] text-muted">{l.minutes} {t(lang, "min")} · {l.langs.join(", ")}</div>
                </div>
                {l.starter && <Pill color="#8B5CF6">{t(lang, "starter")}</Pill>}
              </Card>
            </Link>
          ))}
        </div>

        {topic.bank >= 3 ? (
          <Link href={`/ort/test?id=topic-${topic.id}`}>
            <Button variant="primary" className="w-full">
              <ClipboardCheck size={18} /> {t(lang, "topicTest")} · {Math.min(5, topic.bank)} {t(lang, "questions")}
            </Button>
          </Link>
        ) : (
          <Button variant="primary" className="w-full" disabled>
            <ClipboardCheck size={18} /> {t(lang, "topicTest")}
          </Button>
        )}
        {topic.bank < 3 && <Notice tone="warn">{lang === "ky" ? `Банкта ${topic.bank} тапшырма гана — тест үчүн кеминде 3 керек.` : `В банке ${topic.bank} заданий — для теста нужно минимум 3.`}</Notice>}

        {!!history?.length && (
          <>
            <SectionTitle>{t(lang, "history")}</SectionTitle>
            <Card className="p-1 -mt-1">
              {history.map((h) => (
                <Link key={h.id} href={`/ort/result?id=${h.id}`} className="flex items-center justify-between p-3 text-[14px]">
                  <span>{new Date(h.at).toLocaleString(lang === "ky" ? "ky-KG" : "ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="font-semibold">{h.ok}/{h.n}</span>
                </Link>
              ))}
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
