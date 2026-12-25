"use client";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileJson, FileSpreadsheet } from "lucide-react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Button, Card, Segmented, SectionTitle, cn, useToast } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { useNow } from "@/lib/client/hooks";
import { productiveMinutesByDate, studyMinutesByDate, SUBJECT_GROUPS, SUBJECT_GROUP_META, type Subject } from "@/lib/metrics";
import { addDays, dateKey, formatDateShort, formatMinutesHuman, MONTHS_RU, rangeKeys, weekStart, monthStart, hhmmToMin, minToHHMM, weekdayOf } from "@/lib/time";
import { dailySummaryRows, downloadFile, exportAllJson, sessionRows, toCsv } from "@/lib/client/export";
import { COUNTABLE } from "@/lib/client/day";

type Range = "day" | "week" | "month" | "year";

const tooltipStyle = { background: "var(--card)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--text)", fontSize: 12 };
const axisTick = { fill: "var(--muted)", fontSize: 11 };

/** compact — краткий блок для профиля: период и главные цифры, без графиков и выгрузки. */
export function StatsView({ compact = false }: { compact?: boolean }) {
  const now = useNow(60_000);
  const [range, setRange] = useState<Range>("week");
  const toast = useToast();
  const raw = useLiveQuery(async () => {
    const d = db();
    const [plans, tasks, comps, sessions, sat, cppP, cppT, words, reviews, habits, logs] = await Promise.all([
      d.dailyPlan.toArray(),
      d.dailyTask.toArray(),
      d.taskCompletion.toArray(),
      d.studySession.toArray(),
      d.satResult.toArray(),
      d.cppProgress.toArray(),
      d.cppTopic.count(),
      d.vocabularyWord.toArray(),
      d.vocabularyReview.toArray(),
      d.habit.toArray(),
      d.habitLog.toArray(),
    ]);
    return {
      plans: live(plans),
      tasks: live(tasks),
      comps: live(comps),
      sessions: live(sessions),
      sat: live(sat).sort((a, b) => (a.date < b.date ? -1 : 1)),
      cppP: live(cppP),
      cppTotal: cppT,
      words: live(words),
      reviews: live(reviews),
      habits: live(habits),
      logs: live(logs),
    };
  }, []);

  const model = useMemo(() => {
    if (!raw || now === null) return null;
    const today = dateKey(now);
    const from = range === "day" ? today : range === "week" ? weekStart(today) : range === "month" ? monthStart(today) : addDays(today, -364);
    const days = rangeKeys(from, today);
    const study = studyMinutesByDate(raw.sessions, raw.tasks, raw.comps, now);
    const prod = productiveMinutesByDate(raw.sessions, raw.tasks, raw.comps, now);
    const planByDate = new Map(raw.plans.map((p) => [p.date, p]));
    const compByTask = new Map(raw.comps.map((c) => [c.taskId, c]));
    const tasksByDate = new Map<string, typeof raw.tasks>();
    raw.tasks.forEach((t) => tasksByDate.set(t.date, [...(tasksByDate.get(t.date) ?? []), t]));
    const noReels = raw.habits.find((h) => h.key === "no_reels");
    const logMap = new Map(raw.logs.map((l) => [`${l.habitId}:${l.date}`, l]));

    const dayStats = (d: string) => {
      const ts = (tasksByDate.get(d) ?? []).filter(COUNTABLE);
      const done = ts.filter((t) => compByTask.get(t.id)?.status === "done").length;
      const plan = planByDate.get(d);
      const s = study.get(d);
      const noScroll = (noReels && logMap.get(`${noReels.id}:${d}`)?.status === "done") || plan?.socialMinutes === 0;
      return {
        date: d,
        total: ts.length,
        done,
        pct: ts.length ? Math.round((done / ts.length) * 100) : null,
        excused: !!plan && plan.dayType !== "normal",
        ...(Object.fromEntries(SUBJECT_GROUPS.map((g) => [g, Math.round(s?.[g] ?? 0)])) as Record<Subject, number>),
        study: Math.round(SUBJECT_GROUPS.reduce((a, g) => a + (s?.[g] ?? 0), 0)),
        productive: Math.round(prod.get(d) ?? 0),
        noScroll: !!noScroll,
        wake: plan?.wakeTime ? hhmmToMin(plan.wakeTime) : null,
        bed: plan?.bedTime ? hhmmToMin(plan.bedTime) : null,
      };
    };
    const rows = days.map(dayStats);
    const sum = (k: Subject | "study" | "productive" | "done") => rows.reduce((a, r) => a + r[k], 0);
    const pctRows = rows.filter((r) => r.pct !== null && !r.excused);
    const avgPct = pctRows.length ? Math.round(pctRows.reduce((a, r) => a + (r.pct ?? 0), 0) / pctRows.length) : 0;
    const fromMs = Date.parse(from + "T00:00:00+06:00");
    const wordsLearned = raw.words.filter((w) => w.learnedAt && w.learnedAt >= fromMs).length;
    const reviewsCount = raw.reviews.filter((r) => r.date >= from).length;

    // Год → агрегируем по месяцам.
    const chartRows =
      range === "year"
        ? Array.from({ length: 12 }, (_, i) => {
            const mKey = monthStart(addDays(monthStart(today), 0));
            const [y, m] = mKey.split("-").map(Number);
            const dt = new Date(Date.UTC(y, m - 1 - (11 - i), 1));
            const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
            const rs = rows.filter((r) => r.date.startsWith(key));
            const p = rs.filter((r) => r.pct !== null && !r.excused);
            return {
              label: MONTHS_RU[dt.getUTCMonth()].slice(0, 3),
              ...(Object.fromEntries(SUBJECT_GROUPS.map((g) => [g, rs.reduce((a, r) => a + r[g], 0)])) as Record<Subject, number>),
              pct: p.length ? Math.round(p.reduce((a, r) => a + (r.pct ?? 0), 0) / p.length) : null,
            };
          })
        : rows.map((r) => ({ label: range === "week" ? ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][weekdayOf(r.date)] : formatDateShort(r.date), ...(Object.fromEntries(SUBJECT_GROUPS.map((g) => [g, r[g]])) as Record<Subject, number>), pct: r.pct }));

    // C++: накопительный прогресс по датам подтверждения.
    const passed = raw.cppP.filter((p) => p.status === "passed" && p.passedAt).sort((a, b) => a.passedAt! - b.passedAt!);
    const cppSeries = passed.map((p, i) => ({ label: formatDateShort(dateKey(p.passedAt!)), pct: Math.round(((i + 1) / Math.max(1, raw.cppTotal)) * 100) }));

    // Heatmap: последние 53 недели по плану дня.
    const heatStart = weekStart(addDays(today, -7 * 52));
    const heat = rangeKeys(heatStart, today).map(dayStats);

    return {
      today,
      rows,
      chartRows,
      totals: { study: sum("study"), math: sum("math"), langs: sum("english") + sum("turkish") + sum("chinese"), cpp: sum("cpp"), productive: sum("productive"), done: sum("done"), avgPct, wordsLearned, reviewsCount, noScroll: rows.filter((r) => r.noScroll).length },
      cppSeries,
      heat,
      sleep: rows.filter((r) => r.wake !== null || r.bed !== null).map((r) => ({ label: formatDateShort(r.date), wake: r.wake, bed: r.bed !== null && r.bed < 720 ? r.bed + 1440 : r.bed })),
    };
  }, [raw, now, range]);

  if (!model || !raw) return null;
  const t = model.totals;
  const segmented = (
    <Segmented
      value={range}
      onChange={setRange}
      options={[
        { value: "day", label: "День" },
        { value: "week", label: "Неделя" },
        { value: "month", label: "Месяц" },
        { value: "year", label: "Год" },
      ]}
    />
  );

  if (compact)
    return (
      <div>
        {segmented}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <BigStat label="Учёба всего" value={formatMinutesHuman(t.study)} color="#22D3EE" />
          <BigStat label="Выполнение плана" value={`${t.avgPct}%`} color="#34D399" />
          <BigStat label="Задач выполнено" value={String(t.done)} color="#F59E0B" />
          <BigStat label="Слов выучено" value={`${t.wordsLearned}`} sub={`${t.reviewsCount} повторений`} color="#F472B6" />
        </div>
      </div>
    );

  return (
    <div>
      <BackHeader title="Статистика" sub="Профиль" href="/profile" />
      <div className="px-4 mt-2">{segmented}</div>

      <div className="px-4 mt-4 grid grid-cols-2 gap-3">
        <BigStat label="Учёба всего" value={formatMinutesHuman(t.study)} color="#22D3EE" />
        <BigStat label="Математика + SAT Math" value={formatMinutesHuman(t.math)} color="#3F33D6" />
        <BigStat label="Языки (EN · TR · ZH)" value={formatMinutesHuman(t.langs)} color="#F43F5E" />
        <BigStat label="C++" value={formatMinutesHuman(t.cpp)} color="#5B52FF" />
        <BigStat label="Продуктивное время" value={formatMinutesHuman(t.productive)} color="#22D3EE" />
        <BigStat label="Выполнение плана" value={`${t.avgPct}%`} color="#34D399" />
        <BigStat label="Задач выполнено" value={String(t.done)} color="#F59E0B" />
        <BigStat label="Слов выучено" value={`${t.wordsLearned}`} sub={`${t.reviewsCount} повторений`} color="#F472B6" />
        <BigStat label="Дни без скроллинга" value={`${t.noScroll}`} sub={`из ${model.rows.length}`} color="#10B981" />
        <BigStat label="Лучший SAT" value={raw.sat.length ? String(Math.max(...raw.sat.map((s) => s.total))) : "—"} sub={raw.sat.length ? "из 1600" : "балл не определён"} color="#A78BFA" />
      </div>

      <div className="px-4">
        {range !== "day" && (
          <>
            <SectionTitle>Время обучения, мин</SectionTitle>
            <Card className="p-3 pt-4">
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={model.chartRows} margin={{ left: -20, right: 4, top: 4, bottom: 0 }}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
                    <YAxis tick={axisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--accent-soft)" }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    {SUBJECT_GROUPS.filter((g) => model.chartRows.some((r) => r[g] > 0)).map((g) => (
                      <Bar key={g} dataKey={g} name={SUBJECT_GROUP_META[g].label} stackId="a" fill={SUBJECT_GROUP_META[g].color} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <SectionTitle>Выполнение плана, %</SectionTitle>
            <Card className="p-3 pt-4">
              <div className="h-[180px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={model.chartRows} margin={{ left: -20, right: 4, top: 4, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pctFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34D399" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
                    <YAxis domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="pct" name="План" stroke="#34D399" strokeWidth={2.5} fill="url(#pctFill)" connectNulls />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </>
        )}

        <SectionTitle>Календарь активности</SectionTitle>
        <Card className="p-3">
          <Heatmap days={model.heat} />
        </Card>

        <SectionTitle>Динамика SAT</SectionTitle>
        <Card className="p-3 pt-4">
          {raw.sat.length ? (
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={raw.sat.map((s) => ({ label: formatDateShort(s.date), total: s.total }))} margin={{ left: -14, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis domain={[400, 1600]} tick={axisTick} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="total" name="Балл" stroke="#5B52FF" strokeWidth={3} dot={{ r: 4, fill: "#5B52FF" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-[14px] text-muted p-3">Начальный балл не определён — результатов тестов пока нет.</div>
          )}
        </Card>

        <SectionTitle>Прогресс C++</SectionTitle>
        <Card className="p-3 pt-4">
          {model.cppSeries.length ? (
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={model.cppSeries} margin={{ left: -20, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="stepAfter" dataKey="pct" name="План, %" stroke="#3F33D6" strokeWidth={2.5} fill="#3F33D633" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-[14px] text-muted p-3">Темы ещё не подтверждены.</div>
          )}
        </Card>

        <SectionTitle>Сон (ручные отметки)</SectionTitle>
        <Card className="p-3 pt-4">
          {model.sleep.length ? (
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={model.sleep} margin={{ left: -6, right: 8, top: 4, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="w" domain={[300, 600]} tickFormatter={(v) => minToHHMM(v)} tick={axisTick} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="b" orientation="right" domain={[1200, 1560]} tickFormatter={(v) => minToHHMM(v)} tick={axisTick} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => minToHHMM(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line yAxisId="w" type="monotone" dataKey="wake" name="Подъём" stroke="#F59E0B" strokeWidth={2} connectNulls dot={{ r: 3 }} />
                  <Line yAxisId="b" type="monotone" dataKey="bed" name="Отбой" stroke="#4F46FF" strokeWidth={2} connectNulls dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-[14px] text-muted p-3">Отмечайте подъём и отбой в «Дневнике дня» на главном экране.</div>
          )}
        </Card>

        <SectionTitle>Экспорт данных</SectionTitle>
        <div className="grid gap-2">
          <Button
            onClick={async () => {
              const data = await exportAllJson();
              await downloadFile(`focus1600-${model.today}.json`, JSON.stringify(data, null, 2), "application/json");
            }}
          >
            <FileJson size={18} /> Все данные (JSON)
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={async () => {
                const rows = await dailySummaryRows();
                if (!rows.length) return toast({ text: "Пока нет данных", kind: "info" });
                await downloadFile(`focus1600-days-${model.today}.csv`, toCsv(rows), "text/csv");
              }}
            >
              <FileSpreadsheet size={18} /> Дни (CSV)
            </Button>
            <Button
              onClick={async () => {
                const rows = await sessionRows();
                if (!rows.length) return toast({ text: "Пока нет сессий", kind: "info" });
                await downloadFile(`focus1600-sessions-${model.today}.csv`, toCsv(rows), "text/csv");
              }}
            >
              <Download size={18} /> Сессии (CSV)
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function BigStat({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <Card className="p-4 relative overflow-hidden">
      <div className="absolute top-0 left-4 right-4 h-[2px] rounded-full" style={{ background: color }} />
      <div className="text-[12px] text-muted">{label}</div>
      <div className="text-[22px] font-bold tabular leading-tight mt-1 truncate">{value}</div>
      {sub && <div className="text-[11px] text-faint">{sub}</div>}
    </Card>
  );
}

function Heatmap({ days }: { days: { date: string; pct: number | null; excused: boolean; total: number }[] }) {
  const weeks: (typeof days)[] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const level = (d: (typeof days)[number]) => {
    if (d.excused) return "ex";
    if (d.pct === null || d.total === 0) return 0;
    if (d.pct >= 90) return 4;
    if (d.pct >= 70) return 3;
    if (d.pct >= 40) return 2;
    return 1;
  };
  const colors: Record<string, string> = { 0: "var(--ring-track)", 1: "#4C1D9588", 2: "#6D28D9", 3: "#5B52FF", 4: "#C4B5FD", ex: "#64748B55" };
  return (
    <div>
      <div className="overflow-x-auto no-scrollbar" dir="rtl">
        <div className="flex gap-[3px] w-max" dir="ltr">
          {weeks.map((w, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {w.map((d) => (
                <div key={d.date} title={`${d.date}: ${d.excused ? "отдых" : d.pct === null ? "нет данных" : d.pct + "%"}`} className={cn("h-[11px] w-[11px] rounded-[3px]")} style={{ background: colors[String(level(d))] }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 mt-2 text-[11px] text-muted">
        <span className="mr-auto">отдых/болезнь — серый, без штрафа</span>
        меньше
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="h-[10px] w-[10px] rounded-[3px]" style={{ background: colors[String(l)] }} />
        ))}
        больше
      </div>
    </div>
  );
}
