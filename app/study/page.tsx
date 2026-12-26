"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { BookOpenText, Box, Calculator, ChevronRight, ClipboardList, Code2, FileBarChart2, Languages, MessagesSquare, Settings2, Target, Timer, TriangleAlert } from "lucide-react";
import { Card, PageHeader, ProgressRing, SectionTitle } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { bestSat, cppPlanPercent } from "@/lib/metrics";
import { useNow } from "@/lib/client/hooks";
import { SUBJECTS } from "@/lib/edu/catalog";
import { subjectProgress } from "@/lib/edu/progress";
import { useProfile } from "@/components/ort/common";
import { isChosen, type StudySubjectId } from "@/lib/starter";

export default function StudyHub() {
  const now = useNow(60_000);
  const profile = useProfile();
  const pick = (id: StudySubjectId) => isChosen(profile?.studySubjects, id);
  const data = useLiveQuery(async () => {
    const d = db();
    const [sat, cppP, cppT, words, lp, errors] = await Promise.all([
      d.satResult.toArray(),
      d.cppProgress.toArray(),
      d.cppTopic.count(),
      d.vocabularyWord.toArray(),
      d.lessonProgress.toArray(),
      d.errorJournal.toArray(),
    ]);
    const lw = live(words);
    const t = now ?? 0;
    return {
      best: bestSat(live(sat)),
      cpp: cppPlanPercent(live(cppP), cppT),
      due: lw.filter((w) => w.dueAt <= t).length,
      words: lw.length,
      learned: lw.filter((w) => w.learnedAt).length,
      lp: live(lp),
      errorsDue: live(errors).filter((e) => e.status !== "fixed" && (e.nextReviewAt ?? 0) <= t).length,
    };
  }, [now]);

  return (
    <div>
      <PageHeader title="Обучение" subtitle="BILIORA · программа" />
      <div className="px-4 grid grid-cols-1 gap-3 mt-3">
        <Link href="/lab">
          <Card className="p-4 flex items-center gap-4 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25 bg-[#5B52FF]" />
            <div className="h-[72px] w-[72px] rounded-full bg-[#5B52FF]/15 flex items-center justify-center shrink-0"><Box size={32} className="text-[#5B52FF]" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold text-[#5B52FF]">Interactive 3D</div>
              <div className="text-[17px] font-bold">3D-лаборатория</div>
              <div className="text-[12px] text-muted">Геометрия, биология, география, химия, физика</div>
            </div>
            <ChevronRight className="text-muted" size={18} />
          </Card>
        </Link>
        {pick("ort") && (
          <Link href="/ort">
          <Card className="p-4 flex items-center gap-4 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25 bg-[#10B981]" />
            <div className="h-[72px] w-[72px] rounded-full bg-[#10B981]/15 flex items-center justify-center shrink-0"><SubjectIcon icon="🇰🇬" size={48} /></div>
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold text-[#10B981]">ОРТ / ЖРТ · Кыргызстан</div>
              <div className="text-[17px] font-bold">Подготовка к ОРТ</div>
              <div className="text-[12px] text-muted">Диагностика 60 заданий, уроки, тесты, маршрут</div>
            </div>
            <ChevronRight className="text-muted" size={18} />
          </Card>
        </Link>
        )}
        {SUBJECTS.filter((s) => pick(s.id as StudySubjectId)).map((s) => {
          const p = data ? subjectProgress(s.id, data.lp) : null;
          return (
            <Link key={s.id} href={`/study/${s.id}`}>
              <Card className="p-4 flex items-center gap-4 relative overflow-hidden">
                <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full blur-3xl opacity-25" style={{ background: s.color }} />
                <ProgressRing value={p ? p.pct / 100 : 0} size={72} stroke={7} gradient={s.gradient}>
                  <SubjectIcon icon={s.icon} size={40} />
                </ProgressRing>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-semibold" style={{ color: s.color }}>
                    {s.titleRu} · {s.startLevel} → {s.targetLevel}
                  </div>
                  <div className="text-[17px] font-bold truncate">{p?.current ? p.current.lesson.title : p && p.total ? "Все опубликованные уроки пройдены" : "—"}</div>
                  <div className="text-[12px] text-muted">
                    {p ? `${p.passed}/${p.total} уроков · ${p.pct}%` : ""}
                    {p?.week ? ` · неделя ${p.week}` : ""}
                  </div>
                </div>
                <ChevronRight className="text-muted" size={18} />
              </Card>
            </Link>
          );
        })}

        {(pick("sat") || pick("cpp")) && (
        <div className="grid grid-cols-2 gap-3">
          {pick("sat") && (
          <Link href="/study/sat">
            <Card className="p-4 h-full">
              <BookOpenText className="text-[#5B52FF]" size={22} />
              <div className="font-bold mt-2">SAT 1600</div>
              <div className="text-[12px] text-muted">{data?.best ? `Лучший: ${data.best.total}` : "Начальный балл не определён"}</div>
            </Card>
          </Link>
          )}
          {pick("cpp") && (
          <Link href="/study/cpp">
            <Card className="p-4 h-full">
              <Code2 className="text-[#818CF8]" size={22} />
              <div className="font-bold mt-2">C++</div>
              <div className="text-[12px] text-muted">План: {data?.cpp ?? 0}%</div>
            </Card>
          </Link>
          )}
        </div>
        )}

        <Link href="/settings#subjects" className="text-center text-[13px] text-accent font-semibold py-1">
          Изменить список предметов
        </Link>

        <SectionTitle>Инструменты</SectionTitle>
        <div className="grid grid-cols-2 gap-3 -mt-1">
          {(pick("english") || pick("turkish") || pick("chinese") || pick("sat")) && <Tool href="/study/vocab" icon={<Languages size={22} className="text-[#22D3EE]" />} title="Словарь" text={`${data?.due ?? 0} к повторению · ${data?.learned ?? 0}/${data?.words ?? 0} выучено`} />}
          <Tool href="/study/errors" icon={<TriangleAlert size={22} className="text-[#F87171]" />} title="Журнал ошибок" text={data?.errorsDue ? `${data.errorsDue} к повторению` : "На сегодня всё"} />
          <Tool href="/study/talk" icon={<MessagesSquare size={22} className="text-[#34D399]" />} title="Диалоги" text="Ролевые диалоги из уроков" />
          <Tool href="/study/math-tools" icon={<Calculator size={22} className="text-[#3F33D6]" />} title="Математика" text="Формулы, графики, Desmos" />
          <Tool href="/study/exams" icon={<ClipboardList size={22} className="text-[#F59E0B]" />} title="Тесты" text="Диагностика, контрольные, история" />
          <Tool href="/study/report" icon={<FileBarChart2 size={22} className="text-[#10B981]" />} title="Отчёт недели" text="PDF · JSON · CSV" />
          <Tool href="/focus" icon={<Timer size={22} className="text-[#F472B6]" />} title="Focus Mode" text="Таймер концентрации" />
          <Tool href="/study/settings" icon={<Settings2 size={22} className="text-muted" />} title="Настройки обучения" text="Язык объяснений, голос" />
        </div>
        <Link href="/study/skills">
          <Card className="p-4 flex items-center gap-3">
            <Target size={20} className="text-accent" />
            <div className="flex-1">
              <div className="font-semibold">Навыки по предметам</div>
              <div className="text-[12px] text-muted">Только по проверенным заданиям; без данных — «Не проверено»</div>
            </div>
            <ChevronRight className="text-muted" size={18} />
          </Card>
        </Link>
      </div>
    </div>
  );
}

function Tool({ href, icon, title, text }: { href: string; icon: React.ReactNode; title: string; text: string }) {
  return (
    <Link href={href}>
      <Card className="p-4 h-full">
        {icon}
        <div className="font-bold mt-2">{title}</div>
        <div className="text-[12px] text-muted">{text}</div>
      </Card>
    </Link>
  );
}
