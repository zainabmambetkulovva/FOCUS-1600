"use client";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight, FileJson, FileSpreadsheet, Printer, Save } from "lucide-react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Button, Card, SectionTitle, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live, put } from "@/lib/client/store";
import { getCreds } from "@/lib/client/device";
import { useNow } from "@/lib/client/hooks";
import { COUNTABLE } from "@/lib/client/day";
import { downloadFile, toCsv } from "@/lib/client/export";
import { buildWeeklyReport, reportCsvRows, type WeeklyReportData } from "@/lib/edu/report";
import { SUBJECT_GROUP_META, type Subject } from "@/lib/metrics";
import { addDays, dateKey, formatDateShort, formatMinutesHuman, weekStart } from "@/lib/time";

export default function ReportPage() {
  const now = useNow(60_000);
  const toast = useToast();
  const [offset, setOffset] = useState(0);
  const raw = useLiveQuery(async () => {
    const d = db();
    const [sessions, tasks, comps, plans, lessons, attempts, errors, words, reviews, skills, sat, saved] = await Promise.all([
      d.studySession.toArray(),
      d.dailyTask.toArray(),
      d.taskCompletion.toArray(),
      d.dailyPlan.toArray(),
      d.lessonProgress.toArray(),
      d.assessmentAttempt.toArray(),
      d.errorJournal.toArray(),
      d.vocabularyWord.toArray(),
      d.vocabularyReview.toArray(),
      d.skillProgress.toArray(),
      d.satResult.toArray(),
      d.weeklyReport.toArray(),
    ]);
    return {
      sessions: live(sessions),
      tasks: live(tasks),
      comps: live(comps),
      plans: live(plans),
      lessons: live(lessons),
      attempts: live(attempts),
      errors: live(errors),
      words: live(words),
      reviews: live(reviews),
      skills: live(skills),
      sat: live(sat),
      saved: live(saved),
    };
  }, []);

  const report: WeeklyReportData | null = useMemo(() => {
    if (!raw || now === null) return null;
    const ws = addDays(weekStart(dateKey(now)), -7 * offset);
    const compByTask = new Map(raw.comps.map((c) => [c.taskId, c]));
    const planByDate = new Map(raw.plans.map((p) => [p.date, p]));
    const planPct = new Map<string, number | null>();
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      const ts = raw.tasks.filter((t) => t.date === d && COUNTABLE(t));
      const plan = planByDate.get(d);
      if (!ts.length || (plan && plan.dayType !== "normal") || d > dateKey(now)) planPct.set(d, null);
      else planPct.set(d, Math.round((ts.filter((t) => compByTask.get(t.id)?.status === "done").length / ts.length) * 100));
    }
    return buildWeeklyReport({
      weekStart: ws,
      now,
      sessions: raw.sessions,
      tasks: raw.tasks,
      completions: raw.comps,
      lessons: raw.lessons,
      attempts: raw.attempts,
      errors: raw.errors,
      words: raw.words,
      reviews: raw.reviews,
      skills: raw.skills,
      sat: raw.sat,
      planPct,
    });
  }, [raw, now, offset]);

  if (!report || !raw) return null;
  const savedRec = raw.saved.find((r) => r.weekStart === report.weekStart);
  const fname = `focus1600-report-${report.weekStart}`;

  return (
    <div className="pb-10 report-page">
      <div className="no-print">
        <BackHeader title="Отчёт недели" sub="Воскресный отчёт" />
      </div>
      <div className="px-4">
        <div className="flex items-center gap-2 mt-3 no-print">
          <Button size="sm" ariaLabel="Предыдущая неделя" onClick={() => setOffset((o) => o + 1)}>
            <ChevronLeft size={16} />
          </Button>
          <div className="flex-1 text-center font-semibold">
            {formatDateShort(report.weekStart)} — {formatDateShort(report.weekEnd)}
            {offset === 0 && <span className="text-muted font-normal"> · текущая</span>}
          </div>
          <Button size="sm" ariaLabel="Следующая неделя" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 1))}>
            <ChevronRight size={16} />
          </Button>
        </div>
        <h2 className="print-only text-[22px] font-bold mt-2">
          FOCUS 1600 — отчёт недели {report.weekStart} — {report.weekEnd}
        </h2>

        <div className="grid grid-cols-2 gap-3 mt-4">
          <Stat label="Учебное время" value={formatMinutesHuman(report.totalMinutes)} />
          <Stat label="Выполнение плана" value={report.discipline.avgPlanPct === null ? "нет данных" : `${report.discipline.avgPlanPct}%`} sub={report.discipline.daysCounted ? `по ${report.discipline.daysCounted} дн.` : undefined} />
          <Stat label="Слова" value={`${report.vocab.reviews} повт.`} sub={`+${report.vocab.added} новых · ${report.vocab.learned} выучено`} />
          <Stat label="Ошибки" value={`${report.errors.open} открыто`} sub={`${report.errors.fixedThisWeek} исправлено · ${report.errors.overdue} к повтору`} />
        </div>

        {Object.keys(report.minutesByGroup).length > 0 && (
          <>
            <SectionTitle>Время по направлениям</SectionTitle>
            <Card className="p-4 grid gap-2">
              {(Object.entries(report.minutesByGroup) as [Subject, number][])
                .filter(([, v]) => v > 0)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => (
                  <div key={k}>
                    <div className="flex justify-between text-[13px]">
                      <span>{SUBJECT_GROUP_META[k].label}</span>
                      <span className="tabular text-muted">{formatMinutesHuman(v)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-card-2 mt-1 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${(v / Math.max(1, report.totalMinutes)) * 100}%`, background: SUBJECT_GROUP_META[k].color }} />
                    </div>
                  </div>
                ))}
            </Card>
          </>
        )}

        <SectionTitle>Предметы</SectionTitle>
        <div className="grid gap-3">
          {report.subjects.map((s) => (
            <Card key={s.id} className="p-4 break-inside-avoid">
              <div className="flex items-center justify-between">
                <div className="font-bold">{s.title}</div>
                <div className="text-[12px] text-muted">программа {s.progressPct}%</div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2 text-center">
                <Mini label="Время" value={formatMinutesHuman(s.minutes)} />
                <Mini label="Уроков" value={String(s.lessonsPassed.length)} />
                <Mini label="Тесты" value={s.attempts ? `${s.avgScore}% ср.` : "—"} />
              </div>
              {s.lessonsPassed.length > 0 && <div className="text-[12px] text-muted mt-2">Пройдено: {s.lessonsPassed.join(", ")}</div>}
              {(s.errorsNew > 0 || s.errorsFixed > 0) && (
                <div className="text-[12px] text-muted mt-1">
                  Ошибки: +{s.errorsNew} новых, {s.errorsFixed} исправлено
                </div>
              )}
              {s.weak.length > 0 && <div className="text-[12px] text-danger mt-1">Слабые навыки: {s.weak.join(", ")}</div>}
              {s.untested.length > 0 && <div className="text-[12px] text-faint mt-1">Не проверено: {s.untested.join(", ")}</div>}
              {s.current && <div className="text-[12px] mt-1">Дальше: «{s.current}»</div>}
            </Card>
          ))}
          <Card className="p-4">
            <div className="font-bold">C++</div>
            <div className="text-[13px] text-muted mt-1">Время: {formatMinutesHuman(report.cppMinutes)}</div>
          </Card>
        </div>

        <SectionTitle>SAT</SectionTitle>
        <Card className="p-4 text-[14px]">
          {report.sat.length ? (
            report.sat.map((r) => (
              <div key={r.date + r.total}>
                {formatDateShort(r.date)}: {r.total} (Math {r.math}, R&W {r.rw}) · {r.kind === "official" ? "официальный" : r.kind === "diagnostic" ? "диагностика" : "пробный"}
              </div>
            ))
          ) : (
            <span className="text-muted">На этой неделе результатов SAT не записано.</span>
          )}
        </Card>

        <SectionTitle>Рекомендации на следующую неделю</SectionTitle>
        <Card className="p-4">
          {report.recommendations.length ? (
            <ul className="grid gap-1.5">
              {report.recommendations.map((r, i) => (
                <li key={i} className="text-[14px] flex gap-2">
                  <span className="text-accent">→</span>
                  {r}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted text-[14px]">Нет рекомендаций.</span>
          )}
          <div className="text-[11px] text-faint mt-3">Рекомендации построены по правилам из ваших данных (текущий урок, слабые навыки, долги повторения) — без ИИ.</div>
        </Card>

        <div className="grid gap-2 mt-6 no-print">
          <Button
            variant="primary"
            onClick={async () => {
              const { deviceId } = await getCreds();
              await put("weeklyReport", { id: `${deviceId}:wr:${report.weekStart}`, weekStart: report.weekStart, weekEnd: report.weekEnd, generatedAt: Date.now(), finalized: true, data: report });
              toast({ text: "Отчёт сохранён в историю", kind: "success" });
            }}
          >
            <Save size={18} /> {savedRec ? "Обновить сохранённый отчёт" : "Сохранить отчёт"}
          </Button>
          <div className="grid grid-cols-3 gap-2">
            <Button onClick={() => window.print()}>
              <Printer size={16} /> PDF
            </Button>
            <Button onClick={() => downloadFile(`${fname}.json`, JSON.stringify(report, null, 2), "application/json")}>
              <FileJson size={16} /> JSON
            </Button>
            <Button onClick={() => downloadFile(`${fname}.csv`, toCsv(reportCsvRows(report)), "text/csv")}>
              <FileSpreadsheet size={16} /> CSV
            </Button>
          </div>
          <div className="text-[11px] text-faint px-1">PDF: в окне печати выберите «Сохранить как PDF» (на iPhone — «Поделиться» → «Печать» → жест увеличения на превью).</div>
          {savedRec && <div className="text-[12px] text-muted px-1">Сохранён: {new Date(savedRec.generatedAt).toLocaleString("ru-RU", { timeZone: "Asia/Bishkek" })}</div>}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-3">
      <div className="text-[12px] text-muted">{label}</div>
      <div className={cn("text-[20px] font-bold tabular leading-tight mt-0.5")}>{value}</div>
      {sub && <div className="text-[11px] text-faint">{sub}</div>}
    </Card>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card-2 py-1.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-[14px] font-semibold tabular">{value}</div>
    </div>
  );
}
