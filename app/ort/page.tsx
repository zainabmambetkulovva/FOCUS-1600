"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { BarChart3, ChevronRight, ClipboardList, Route, Settings2, Sparkles, TriangleAlert, UserRound } from "lucide-react";
import { Button, Card, Pill, SectionTitle } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { MasteryBar, Notice, useCatalog, useIsOwner, useLang, useMastery, useProfile } from "@/components/ort/common";
import { routeFor } from "@/components/ort/plan";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { tr } from "@/lib/client/ort";
import { useNow } from "@/lib/client/hooks";
import { t } from "@/lib/ort/i18n";

export default function OrtHub() {
  const lang = useLang();
  const owner = useIsOwner();
  const profile = useProfile();
  const mastery = useMastery();
  const { catalog, offline, loading } = useCatalog();
  const now = useNow(60_000);
  const attempts = useLiveQuery(async () => live(await db().ortAttempt.toArray()).sort((a, b) => b.startedAt - a.startedAt), []);
  const lastDiag = attempts?.find((a) => a.testId === "diag-main" && a.status === "finished");
  const open = attempts?.filter((a) => a.status === "in_progress" && (!a.deadlineAt || a.deadlineAt > (now ?? 0)));
  const steps = catalog && mastery && now ? routeFor(catalog, profile, mastery, !!lastDiag, now, 3) : [];
  const topicById = new Map(catalog?.topics.map((x) => [x.id, x]));
  const chosen = new Set(["main", "state", ...(profile?.ortSubjects ?? [])]);

  return (
    <div className="pb-8">
      <BackHeader title={t(lang, "ortFull")} sub={t(lang, "hubSub")} href="/study" />
      <div className="px-4 mt-3 grid grid-cols-1 gap-3">
        {offline && <Notice tone="warn">{t(lang, "offline")}</Notice>}
        {loading && !catalog && <div className="text-muted text-[14px] px-1">{t(lang, "loading")}</div>}
        {!loading && !catalog && <Notice tone="warn">{t(lang, "needInternet")}</Notice>}

        <Card className="p-4 relative overflow-hidden">
          <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25 bg-[#5B52FF]" />
          <div className="flex items-center gap-2 text-[13px] font-semibold text-accent">
            <Sparkles size={16} /> {t(lang, "diagnostic")} · 60
          </div>
          {lastDiag ? (
            <>
              <div className="text-[28px] font-bold mt-1">{lastDiag.scorePct ?? 0}%</div>
              <div className="text-[12px] text-muted">
                {lastDiag.correct}/{lastDiag.total} · {new Date(lastDiag.finishedAt ?? lastDiag.startedAt).toLocaleDateString(lang === "ky" ? "ky-KG" : "ru-RU")}
              </div>
              <div className="flex gap-2 mt-3">
                <Link href={`/ort/result?id=${lastDiag.id}`}><Button size="sm">{t(lang, "result")}</Button></Link>
                <Link href="/ort/test?id=diag-main"><Button size="sm" variant="ghost">{t(lang, "tryAgain")}</Button></Link>
              </div>
            </>
          ) : (
            <>
              <div className="text-[15px] mt-1">{lang === "ky" ? "Деңгээлиңизди аныктап, жеке маршрут алыңыз." : "Определите уровень и получите индивидуальный маршрут."}</div>
              <div className="text-[12px] text-muted mt-1">{t(lang, "diagnosticNote")}</div>
              <Link href="/ort/test?id=diag-main" className="block mt-3"><Button variant="primary" className="w-full">{t(lang, "startDiagnostic")}</Button></Link>
            </>
          )}
        </Card>

        {!!open?.length && (
          <Card className="p-4">
            <div className="text-[13px] font-semibold text-[#F59E0B]">{lang === "ky" ? "Бүтпөгөн тест" : "Незавершённый тест"}</div>
            {open.map((a) => (
              <Link key={a.id} href={`/ort/test?id=${a.testId}`} className="flex items-center justify-between mt-2">
                <span className="text-[15px] font-medium truncate">{catalog?.tests.find((x) => x.id === a.testId) ? tr(lang, catalog.tests.find((x) => x.id === a.testId)!) : a.testId}</span>
                <span className="text-accent text-[14px] font-semibold shrink-0">{t(lang, "continue")} →</span>
              </Link>
            ))}
          </Card>
        )}

        <SectionTitle action={<Link href="/ort/route" className="text-[13px] text-accent font-semibold">{lang === "ky" ? "Толук" : "Весь маршрут"}</Link>}>{t(lang, "route")}</SectionTitle>
        <Card className="p-2 -mt-1">
          {!steps.length && <div className="p-3 text-[14px] text-muted">{t(lang, "routeEmpty")}</div>}
          {steps.map((s, i) => {
            const tp = s.topicId ? topicById.get(s.topicId) : null;
            const href = s.kind === "diagnostic" ? "/ort/test?id=diag-main" : s.lessonId && s.kind !== "review" ? `/ort/lesson?id=${s.lessonId}` : `/ort/topic?id=${s.topicId}`;
            return (
              <Link key={i} href={href} className="flex items-start gap-3 p-3 rounded-2xl active:bg-card-2">
                <div className="h-7 w-7 rounded-full bg-accent-soft text-accent text-[13px] font-bold flex items-center justify-center shrink-0">{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-semibold">{tp ? tr(lang, tp) : t(lang, "diagnostic")}</div>
                  <div className="text-[12px] text-muted mt-0.5">{s.reason[lang]}</div>
                </div>
                <ChevronRight size={16} className="text-muted mt-1.5" />
              </Link>
            );
          })}
        </Card>

        <SectionTitle>{t(lang, "directions")}</SectionTitle>
        <div className="grid grid-cols-1 gap-3 -mt-1">
          {catalog?.subjects
            .filter((s) => s.kind !== "subject" || chosen.has(s.id))
            .map((s) => {
              const tops = catalog.topics.filter((x) => x.subjectId === s.id);
              const tested = tops.filter((x) => mastery?.get(x.id) && mastery.get(x.id)!.status !== "untested");
              const avg = tested.length ? Math.round(tested.reduce((a, x) => a + mastery!.get(x.id)!.mastery, 0) / tested.length) : null;
              return (
                <Link key={s.id} href={`/ort/subject?id=${s.id}`}>
                  <Card className="p-4">
                    <div className="flex items-center gap-3">
                      <SubjectIcon icon={s.icon} size={44} />
                      <div className="flex-1 min-w-0">
                        <div className="text-[16px] font-bold truncate">{tr(lang, s)}</div>
                        <div className="text-[12px] text-muted">
                          {s.kind === "main" ? t(lang, "mainTest") : s.kind === "state" ? t(lang, "stateTest") : t(lang, "subjectTests")} · {tested.length}/{tops.length} {t(lang, "topics").toLowerCase()}
                        </div>
                      </div>
                      <ChevronRight className="text-muted" size={18} />
                    </div>
                    <MasteryBar className="mt-3" lang={lang} m={avg === null ? undefined : ({ mastery: avg, status: avg >= 80 ? "mastered" : avg >= 50 ? "developing" : "weak" } as never)} />
                  </Card>
                </Link>
              );
            })}
          {catalog && !(profile?.ortSubjects?.length) && (
            <Link href="/ort/profile">
              <Card className="p-4 flex items-center gap-3">
                <Pill color="#5B52FF">+</Pill>
                <div className="flex-1 text-[14px]">{t(lang, "subjectTests")}: {t(lang, "chooseSubjects").toLowerCase()}</div>
                <ChevronRight className="text-muted" size={18} />
              </Card>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <Tile href="/ort/tests" icon={<ClipboardList size={22} className="text-[#F59E0B]" />} title={t(lang, "tests")} />
          <Tile href="/ort/route" icon={<Route size={22} className="text-[#22D3EE]" />} title={t(lang, "route")} />
          <Tile href="/ort/stats" icon={<BarChart3 size={22} className="text-[#10B981]" />} title={t(lang, "stats")} />
          <Tile href="/study/errors" icon={<TriangleAlert size={22} className="text-[#F87171]" />} title={t(lang, "errors")} />
          <Tile href="/ort/profile" icon={<UserRound size={22} className="text-[#5B52FF]" />} title={t(lang, "profile")} />
          {owner && <Tile href="/admin" icon={<Settings2 size={22} className="text-muted" />} title={lang === "ky" ? "Мазмунду башкаруу" : "Управление контентом"} />}
        </div>
      </div>
    </div>
  );
}

function Tile({ href, icon, title }: { href: string; icon: React.ReactNode; title: string }) {
  return (
    <Link href={href}>
      <Card className="p-4 h-full">
        {icon}
        <div className="font-bold mt-2 text-[15px]">{title}</div>
      </Card>
    </Link>
  );
}
