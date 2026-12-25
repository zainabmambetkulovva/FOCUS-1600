"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Card, Empty, SectionTitle } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { MasteryBar, fmtDuration, useCatalog, useLang, useMastery } from "@/components/ort/common";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { tr } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";

export default function StatsPage() {
  const lang = useLang();
  const mastery = useMastery();
  const { catalog } = useCatalog();
  const data = useLiveQuery(async () => {
    const [atts, practice] = await Promise.all([db().ortAttempt.toArray(), db().ortPractice.toArray()]);
    return { atts: live(atts).filter((a) => a.status === "finished").sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0)), practice: live(practice) };
  }, []);
  const testTitle = (id: string) => {
    const x = catalog?.tests.find((y) => y.id === id);
    if (x) return tr(lang, x);
    const tp = id.startsWith("topic-") ? catalog?.topics.find((y) => y.id === id.slice(6)) : null;
    if (tp) return `${t(lang, "topicTest")}: ${tr(lang, tp)}`;
    const sec = id.startsWith("section-") ? catalog?.sections.find((y) => y.id === id.slice(8)) : null;
    return sec ? `${t(lang, "sectionTest")}: ${tr(lang, sec)}` : id;
  };
  const answered = data ? data.atts.reduce((s, a) => s + a.total, 0) : 0;
  const correct = data ? data.atts.reduce((s, a) => s + a.correct, 0) : 0;
  const time = data ? data.atts.reduce((s, a) => s + (a.durationSec ?? 0), 0) : 0;
  const tested = mastery ? [...mastery.values()].filter((m) => m.status !== "untested") : [];

  return (
    <div className="pb-8">
      <BackHeader title={t(lang, "stats")} sub={t(lang, "ort")} href="/ort" />
      <div className="px-4 mt-3">
        <div className="grid grid-cols-3 gap-2">
          <Stat label={t(lang, "tests")} value={String(data?.atts.length ?? 0)} />
          <Stat label={lang === "ky" ? "Туура" : "Верно"} value={answered ? `${Math.round((correct / answered) * 100)}%` : "—"} />
          <Stat label={lang === "ky" ? "Көнүгүү" : "Упражнений"} value={String(data?.practice.length ?? 0)} />
        </div>
        {time > 0 && <div className="text-[12px] text-muted mt-2 px-1">{lang === "ky" ? "Тесттерге убакыт" : "Время в тестах"}: {fmtDuration(time, lang)}</div>}

        {catalog && (
          <>
            <SectionTitle>{t(lang, "mastery")}</SectionTitle>
            {!tested.length && <Card className="p-2 -mt-1"><Empty title={t(lang, "untested")} text={lang === "ky" ? "Өздөштүрүү тест жана көнүгүү жоопторунан гана эсептелет." : "Освоение считается только по ответам в тестах и упражнениях."} /></Card>}
            {catalog.subjects.map((s) => {
              const tops = catalog.topics.filter((x) => x.subjectId === s.id && mastery?.get(x.id) && mastery.get(x.id)!.status !== "untested");
              if (!tops.length) return null;
              return (
                <Card key={s.id} className="p-4 mb-2">
                  <div className="font-semibold text-[15px] mb-2 flex items-center gap-2"><SubjectIcon icon={s.icon} size={24} />{tr(lang, s)}</div>
                  <div className="grid gap-2.5">
                    {tops.sort((a, b) => mastery!.get(a.id)!.mastery - mastery!.get(b.id)!.mastery).map((x) => (
                      <Link key={x.id} href={`/ort/topic?id=${x.id}`}>
                        <div className="text-[13px] truncate">{tr(lang, x)}</div>
                        <MasteryBar lang={lang} m={mastery!.get(x.id)} />
                      </Link>
                    ))}
                  </div>
                </Card>
              );
            })}
          </>
        )}

        <SectionTitle>{t(lang, "history")}</SectionTitle>
        <Card className="p-1 -mt-1">
          {!data?.atts.length && <Empty title={lang === "ky" ? "Тесттер азырынча жок" : "Тестов пока нет"} />}
          {data?.atts.map((a) => (
            <Link key={a.id} href={`/ort/result?id=${a.id}`} className="flex items-center gap-3 p-3">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-medium truncate">{testTitle(a.testId)}</div>
                <div className="text-[12px] text-muted">{new Date(a.finishedAt ?? a.startedAt).toLocaleString(lang === "ky" ? "ky-KG" : "ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[15px] font-bold">{a.scorePct ?? 0}%</div>
                <div className="text-[11px] text-muted">{a.correct}/{a.total}</div>
              </div>
            </Link>
          ))}
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card className="p-3 text-center">
      <div className="text-[20px] font-bold">{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </Card>
  );
}
