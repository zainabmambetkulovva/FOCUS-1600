import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { isPushConfigured, sendToDevice } from "./push";
import { atMinute, dateKey, weekdayOf, weekStart } from "../time";
import { effectiveTasks, neighbourDates, resolveTemplateId } from "../schedule";
import { focusEndNotifications, learningDigestNotifications, planNotifications, type NotifyDay } from "../notify-plan";

/** Время ежедневной учебной сводки (Asia/Bishkek). */
export const DIGEST_MINUTE = 18 * 60;

export const HEARTBEAT_ID = "cron";

/**
 * Один проход планировщика: для каждого устройства с push-подписками
 * вычисляет уведомления, попавшие в окно, и отправляет их ровно один раз.
 */
export async function runNotificationTick(now = Date.now()) {
  const summary = { devices: 0, planned: 0, sent: 0, skippedDuplicates: 0, removedSubscriptions: 0, errors: 0 };
  if (!isPushConfigured()) {
    await heartbeat(0, "VAPID ключи не настроены");
    return { ...summary, error: "VAPID ключи не настроены" };
  }

  const devices = await prisma.device.findMany({
    where: { pushSubscriptions: { some: {} } },
    select: { id: true, settings: true, learningSettings: { select: { subjectNotify: true, deletedAt: true } } },
  });

  const { yesterday, today, tomorrow } = neighbourDates(dateKey(now));
  const dates = [yesterday, today, tomorrow];

  for (const device of devices) {
    summary.devices++;
    try {
      const s = device.settings;
      const settings = {
        notificationsEnabled: s?.notificationsEnabled ?? true,
        notifyLeadMinutes: s?.notifyLeadMinutes ?? 5,
        notifyAtStart: s?.notifyAtStart ?? true,
        soundEnabled: s?.soundEnabled ?? true,
        subjectNotify: (device.learningSettings && !device.learningSettings.deletedAt ? device.learningSettings.subjectNotify : {}) as Record<string, boolean>,
      };
      if (!settings.notificationsEnabled) continue;
      const weekdayModes = (s?.weekdayModes ?? {}) as Record<string, string>;

      const [templates, items, plans, tasks, completions, sessions] = await Promise.all([
        prisma.scheduleTemplate.findMany({ where: { deviceId: device.id, deletedAt: null }, orderBy: { sortOrder: "asc" } }),
        prisma.scheduleItem.findMany({ where: { deviceId: device.id, deletedAt: null } }),
        prisma.dailyPlan.findMany({ where: { deviceId: device.id, date: { in: dates }, deletedAt: null } }),
        prisma.dailyTask.findMany({ where: { deviceId: device.id, date: { in: dates }, deletedAt: null } }),
        prisma.taskCompletion.findMany({ where: { deviceId: device.id, date: { in: dates }, deletedAt: null } }),
        prisma.studySession.findMany({ where: { deviceId: device.id, status: "running", deletedAt: null } }),
      ]);

      const days: NotifyDay[] = dates.map((date) => {
        const plan = plans.find((p) => p.date === date);
        const tplId = resolveTemplateId(date, plan, weekdayModes, templates);
        return {
          date,
          dayType: plan?.dayType ?? "normal",
          tasks: effectiveTasks(date, plan, tasks, tplId, items),
        };
      });
      const closed = new Set(completions.map((c) => c.taskId));
      const planned = [
        ...planNotifications(now, days, settings, closed),
        ...focusEndNotifications(
          now,
          sessions.map((x) => ({
            id: x.id,
            title: x.title,
            status: x.status,
            plannedMinutes: x.plannedMinutes,
            accumulatedMs: x.accumulatedMs,
            lastResumedAt: x.lastResumedAt?.getTime() ?? null,
          })),
          settings,
        ),
      ];
      const digestAt = atMinute(today, DIGEST_MINUTE);
      if (digestAt <= now && digestAt > now - 10 * 60_000) {
        const [wordsDue, errorsDue, report] = await Promise.all([
          prisma.vocabularyWord.count({ where: { deviceId: device.id, deletedAt: null, dueAt: { lte: new Date(now) } } }),
          prisma.errorJournal.count({ where: { deviceId: device.id, deletedAt: null, status: { not: "fixed" }, nextReviewAt: { lte: new Date(now) } } }),
          prisma.weeklyReport.findFirst({ where: { deviceId: device.id, deletedAt: null, weekStart: weekStart(today) }, select: { id: true } }),
        ]);
        planned.push(...learningDigestNotifications(now, { date: today, at: digestAt, weekday: weekdayOf(today), wordsDue, errorsDue, reportSaved: !!report }, settings));
      }
      summary.planned += planned.length;

      for (const n of planned) {
        // Сначала резервируем ключ: при параллельных вызовах отправит только один.
        try {
          await prisma.notificationLog.create({
            data: { deviceId: device.id, key: n.key, title: n.title, body: n.body, scheduledFor: new Date(n.at), status: "pending" },
          });
        } catch (e) {
          if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
            summary.skippedDuplicates++;
            continue;
          }
          throw e;
        }
        const r = await sendToDevice(device.id, { title: n.title, body: n.body, url: n.url, tag: n.key, silent: n.silent });
        summary.removedSubscriptions += r.removed;
        if (r.delivered > 0) summary.sent++;
        await prisma.notificationLog.update({
          where: { deviceId_key: { deviceId: device.id, key: n.key } },
          data: { status: r.delivered > 0 ? "sent" : r.failed > 0 ? "failed" : "no_subscription", delivered: r.delivered },
        });
      }
    } catch (e) {
      summary.errors++;
      console.error("notify tick device error", e);
    }
  }

  // Чистим журнал старше 30 дней.
  await prisma.notificationLog.deleteMany({ where: { sentAt: { lt: new Date(now - 30 * 86_400_000) } } }).catch(() => undefined);
  await heartbeat(summary.sent, summary.errors ? `${summary.errors} ошибок` : null);
  return summary;
}

async function heartbeat(sent: number, error: string | null) {
  await prisma.schedulerHeartbeat.upsert({
    where: { id: HEARTBEAT_ID },
    create: { id: HEARTBEAT_ID, lastRunAt: new Date(), lastSent: sent, lastError: error },
    update: { lastRunAt: new Date(), lastSent: sent, lastError: error },
  });
}
