import "server-only";
import { prisma } from "./db";
import { HttpError, hashSecret } from "./auth";
import { hashPassword, newPasswordError, normalizeEmail } from "./password";

/**
 * Управление учениками из админ-панели. Вызывается только после requireAdmin.
 * Хеши паролей и ключей никогда не возвращаются.
 */

const DAY = 86_400_000;
const ID = /^[A-Za-z0-9_-]{1,120}$/;

function checkId(v: unknown): string {
  if (typeof v !== "string" || !ID.test(v)) throw new HttpError(400, "Неверный id");
  return v;
}

function json<T>(v: unknown, fallback: T): T {
  return (v ?? fallback) as T;
}

/** Минуты завершённых и активных сессий за период. */
async function minutesByDevice(since: string, deviceIds?: string[]) {
  const rows = await prisma.studySession.groupBy({
    by: ["deviceId"],
    where: { date: { gte: since }, deletedAt: null, status: { not: "cancelled" }, ...(deviceIds ? { deviceId: { in: deviceIds } } : {}) },
    _sum: { accumulatedMs: true },
  });
  return new Map(rows.map((r) => [r.deviceId, Math.round((r._sum.accumulatedMs ?? 0) / 60_000)]));
}

/** Названия тестов для отображения (тест из каталога, тест по теме или разделу). */
async function testTitles(ids: string[]): Promise<Map<string, string>> {
  const uniq = [...new Set(ids)];
  const topicIds = uniq.map((i) => /^topic-(.+)$/.exec(i)?.[1]).filter((x): x is string => !!x);
  const sectionIds = uniq.map((i) => /^section-(.+)$/.exec(i)?.[1]).filter((x): x is string => !!x);
  const [tests, topics, sections] = await Promise.all([
    prisma.ortTest.findMany({ where: { id: { in: uniq } }, select: { id: true, titleRu: true } }),
    topicIds.length ? prisma.ortTopic.findMany({ where: { id: { in: topicIds } }, select: { id: true, titleRu: true } }) : [],
    sectionIds.length ? prisma.ortSection.findMany({ where: { id: { in: sectionIds } }, select: { id: true, titleRu: true } }) : [],
  ]);
  const m = new Map<string, string>(tests.map((t) => [t.id, t.titleRu]));
  for (const t of topics) m.set(`topic-${t.id}`, `Тема: ${t.titleRu}`);
  for (const t of sections) m.set(`section-${t.id}`, `Раздел: ${t.titleRu}`);
  return m;
}

async function topicTitles(ids: string[]): Promise<Map<string, string>> {
  const rows = await prisma.ortTopic.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true, titleRu: true } });
  return new Map(rows.map((r) => [r.id, r.titleRu]));
}

const dateKey = (t: number) => new Date(t).toISOString().slice(0, 10);

export async function adminOverview() {
  const now = Date.now();
  const [accounts, devices, active1, active7, new7, attempts, avg, minutes7, blocked, recentAccounts, recentAttempts] = await Promise.all([
    prisma.account.count(),
    prisma.device.count(),
    prisma.device.count({ where: { lastSeenAt: { gte: new Date(now - DAY) }, account: { isNot: null } } }),
    prisma.device.count({ where: { lastSeenAt: { gte: new Date(now - 7 * DAY) }, account: { isNot: null } } }),
    prisma.account.count({ where: { createdAt: { gte: new Date(now - 7 * DAY) } } }),
    prisma.ortAttempt.count({ where: { status: "finished", deletedAt: null } }),
    prisma.ortAttempt.aggregate({ where: { status: "finished", deletedAt: null, scorePct: { not: null } }, _avg: { scorePct: true } }),
    prisma.studySession.aggregate({ where: { date: { gte: dateKey(now - 6 * DAY) }, deletedAt: null, status: { not: "cancelled" } }, _sum: { accumulatedMs: true } }),
    prisma.account.count({ where: { disabledAt: { not: null } } }),
    prisma.account.findMany({ orderBy: { createdAt: "desc" }, take: 6, select: { id: true, email: true, createdAt: true, device: { select: { studentProfile: { select: { firstName: true, lastName: true } } } } } }),
    prisma.ortAttempt.findMany({
      where: { status: "finished", deletedAt: null, device: { account: { isNot: null } } },
      orderBy: { finishedAt: "desc" },
      take: 8,
      select: { id: true, testId: true, kind: true, scorePct: true, correct: true, total: true, finishedAt: true, device: { select: { account: { select: { id: true, email: true } }, studentProfile: { select: { firstName: true, lastName: true } } } } },
    }),
  ]);
  const titles = await testTitles(recentAttempts.map((x) => x.testId));
  return {
    totals: {
      accounts,
      devices,
      active1,
      active7,
      new7,
      blocked,
      ortFinished: attempts,
      ortAvgPct: avg._avg.scorePct == null ? null : Math.round(avg._avg.scorePct),
      minutes7: Math.round((minutes7._sum.accumulatedMs ?? 0) / 60_000),
    },
    recentAccounts: recentAccounts.map((a) => ({ id: a.id, email: a.email, createdAt: a.createdAt.getTime(), name: fullName(a.device.studentProfile) })),
    recentAttempts: recentAttempts.map((x) => ({
      id: x.id,
      testId: x.testId,
      title: titles.get(x.testId) ?? x.testId,
      kind: x.kind,
      scorePct: x.scorePct,
      correct: x.correct,
      total: x.total,
      finishedAt: x.finishedAt?.getTime() ?? null,
      accountId: x.device.account?.id ?? null,
      name: fullName(x.device.studentProfile) || x.device.account?.email || "—",
    })),
  };
}

function fullName(p: { firstName: string; lastName: string } | null | undefined) {
  return p ? `${p.firstName} ${p.lastName}`.trim() : "";
}

export async function adminStudents() {
  const rows = await prisma.account.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      createdAt: true,
      disabledAt: true,
      deviceId: true,
      device: {
        select: {
          lastSeenAt: true,
          studentProfile: { select: { firstName: true, lastName: true, school: true, grade: true, studySubjects: true } },
          _count: { select: { tokens: true } },
        },
      },
    },
  });
  const ids = rows.map((r) => r.deviceId);
  const [mins, ort] = await Promise.all([
    minutesByDevice(dateKey(Date.now() - 6 * DAY), ids),
    prisma.ortAttempt.groupBy({ by: ["deviceId"], where: { deviceId: { in: ids }, status: "finished", deletedAt: null }, _count: { _all: true }, _avg: { scorePct: true } }),
  ]);
  const ortMap = new Map(ort.map((o) => [o.deviceId, o]));
  return rows.map((r) => {
    const p = r.device.studentProfile;
    const o = ortMap.get(r.deviceId);
    return {
      id: r.id,
      email: r.email,
      name: fullName(p),
      school: p?.school ?? "",
      grade: p?.grade ?? "",
      subjects: json<string[]>(p?.studySubjects, ["*"]),
      createdAt: r.createdAt.getTime(),
      lastSeenAt: r.device.lastSeenAt.getTime(),
      disabled: !!r.disabledAt,
      sessions: r.device._count.tokens + 1,
      minutes7: mins.get(r.deviceId) ?? 0,
      ortCount: o?._count._all ?? 0,
      ortAvgPct: o?._avg.scorePct == null ? null : Math.round(o._avg.scorePct),
    };
  });
}

export async function adminStudent(idRaw: unknown) {
  const id = checkId(idRaw);
  const a = await prisma.account.findUnique({ where: { id }, select: { id: true, email: true, createdAt: true, updatedAt: true, disabledAt: true, deviceId: true } });
  if (!a) throw new HttpError(404, "Ученик не найден");
  const d = a.deviceId;
  const since30 = dateKey(Date.now() - 29 * DAY);
  const [device, profile, tokens, attempts, mastery, sessions, tasks, done, lessons, vocab, errors] = await Promise.all([
    prisma.device.findUnique({ where: { id: d }, select: { createdAt: true, lastSeenAt: true, label: true } }),
    prisma.studentProfile.findUnique({ where: { deviceId: d } }),
    prisma.deviceToken.findMany({ where: { deviceId: d }, orderBy: { lastUsedAt: "desc" }, select: { id: true, label: true, createdAt: true, lastUsedAt: true } }),
    prisma.ortAttempt.findMany({ where: { deviceId: d, deletedAt: null }, orderBy: { startedAt: "desc" }, take: 50, select: { id: true, testId: true, kind: true, subjectId: true, status: true, scorePct: true, correct: true, total: true, startedAt: true, finishedAt: true, durationSec: true } }),
    prisma.topicMastery.findMany({ where: { deviceId: d, deletedAt: null }, orderBy: { mastery: "desc" }, select: { topicId: true, subjectId: true, mastery: true, evidence: true, status: true, lastActivityAt: true } }),
    prisma.studySession.findMany({ where: { deviceId: d, deletedAt: null, date: { gte: since30 }, status: { not: "cancelled" } }, select: { date: true, subject: true, accumulatedMs: true } }),
    prisma.dailyTask.count({ where: { deviceId: d, deletedAt: null } }),
    prisma.taskCompletion.count({ where: { deviceId: d, deletedAt: null, status: "done" } }),
    prisma.lessonProgress.count({ where: { deviceId: d, deletedAt: null } }),
    prisma.vocabularyWord.count({ where: { deviceId: d, deletedAt: null } }),
    prisma.errorJournal.count({ where: { deviceId: d, deletedAt: null } }),
  ]);
  const [titles, topics] = await Promise.all([testTitles(attempts.map((x) => x.testId)), topicTitles(mastery.map((m) => m.topicId))]);
  const bySubject: Record<string, number> = {};
  const byDay: Record<string, number> = {};
  for (const s of sessions) {
    const m = s.accumulatedMs / 60_000;
    bySubject[s.subject] = (bySubject[s.subject] ?? 0) + m;
    byDay[s.date] = (byDay[s.date] ?? 0) + m;
  }
  const days = Array.from({ length: 30 }, (_, i) => {
    const k = dateKey(Date.now() - (29 - i) * DAY);
    return { date: k, minutes: Math.round(byDay[k] ?? 0) };
  });
  return {
    account: { id: a.id, email: a.email, createdAt: a.createdAt.getTime(), updatedAt: a.updatedAt.getTime(), disabled: !!a.disabledAt, disabledAt: a.disabledAt?.getTime() ?? null },
    device: device ? { createdAt: device.createdAt.getTime(), lastSeenAt: device.lastSeenAt.getTime(), label: device.label } : null,
    profile: profile
      ? {
          firstName: profile.firstName,
          lastName: profile.lastName,
          birthDate: profile.birthDate,
          school: profile.school,
          grade: profile.grade,
          uiLang: profile.uiLang,
          subjects: json<string[]>(profile.studySubjects, ["*"]),
          ortSubjects: json<string[]>(profile.ortSubjects, []),
        }
      : null,
    tokens: tokens.map((t) => ({ id: t.id, label: t.label, createdAt: t.createdAt.getTime(), lastUsedAt: t.lastUsedAt.getTime() })),
    attempts: attempts.map((x) => ({ ...x, title: titles.get(x.testId) ?? x.testId, startedAt: x.startedAt.getTime(), finishedAt: x.finishedAt?.getTime() ?? null })),
    mastery: mastery.map((m) => ({ ...m, title: topics.get(m.topicId) ?? m.topicId, lastActivityAt: m.lastActivityAt?.getTime() ?? null })),
    study: { days, bySubject: Object.fromEntries(Object.entries(bySubject).map(([k, v]) => [k, Math.round(v)])), total30: Math.round(sessions.reduce((s, x) => s + x.accumulatedMs, 0) / 60_000) },
    counts: { tasks, tasksDone: done, lessons, vocab, errors },
  };
}

export async function adminSetPassword(idRaw: unknown, password: unknown) {
  const id = checkId(idRaw);
  const err = newPasswordError(password);
  if (err) throw new HttpError(400, err);
  const a = await prisma.account.findUnique({ where: { id }, select: { deviceId: true } });
  if (!a) throw new HttpError(404, "Ученик не найден");
  const passwordHash = await hashPassword(password as string);
  await prisma.$transaction([
    prisma.account.update({ where: { id }, data: { passwordHash } }),
    // Входы с других устройств завершаются; основное устройство ученика остаётся в аккаунте.
    prisma.deviceToken.deleteMany({ where: { deviceId: a.deviceId } }),
  ]);
  return { ok: true };
}

export async function adminRevokeTokens(idRaw: unknown) {
  const id = checkId(idRaw);
  const a = await prisma.account.findUnique({ where: { id }, select: { deviceId: true } });
  if (!a) throw new HttpError(404, "Ученик не найден");
  const r = await prisma.deviceToken.deleteMany({ where: { deviceId: a.deviceId } });
  return { revoked: r.count };
}

export async function adminSetDisabled(idRaw: unknown, disabled: unknown) {
  const id = checkId(idRaw);
  const a = await prisma.account.update({ where: { id }, data: { disabledAt: disabled === true ? new Date() : null }, select: { disabledAt: true } }).catch(() => null);
  if (!a) throw new HttpError(404, "Ученик не найден");
  return { disabled: !!a.disabledAt };
}

export async function adminChangeEmail(idRaw: unknown, emailRaw: unknown) {
  const id = checkId(idRaw);
  const email = normalizeEmail(emailRaw);
  if (!email) throw new HttpError(400, "Неверный email");
  const taken = await prisma.account.findUnique({ where: { email }, select: { id: true } });
  if (taken && taken.id !== id) throw new HttpError(409, "Этот email уже занят");
  const a = await prisma.account.update({ where: { id }, data: { email }, select: { deviceId: true } }).catch(() => null);
  if (!a) throw new HttpError(404, "Ученик не найден");
  await prisma.studentProfile.updateMany({ where: { deviceId: a.deviceId }, data: { email } });
  return { email };
}

/** Удаление аккаунта вместе со всеми данными ученика. Только по явному подтверждению email. */
export async function adminDeleteStudent(idRaw: unknown, confirm: unknown) {
  const id = checkId(idRaw);
  const a = await prisma.account.findUnique({ where: { id }, select: { email: true, deviceId: true } });
  if (!a) throw new HttpError(404, "Ученик не найден");
  if (normalizeEmail(confirm) !== a.email) throw new HttpError(400, "Для удаления введите email ученика точно");
  await prisma.device.delete({ where: { id: a.deviceId } });
  return { ok: true };
}

export async function adminSecurity(currentToken: string) {
  const now = new Date();
  const [sessions, locks] = await Promise.all([
    prisma.adminSession.findMany({ where: { expiresAt: { gt: now } }, orderBy: { createdAt: "desc" }, select: { id: true, tokenHash: true, createdAt: true, expiresAt: true } }),
    prisma.authThrottle.findMany({ where: { OR: [{ lockedUntil: { gt: now } }, { failures: { gt: 0 }, windowStart: { gt: new Date(now.getTime() - 15 * 60_000) } }] }, orderBy: { windowStart: "desc" }, take: 100 }),
  ]);
  const mine = hashSecret(currentToken);
  return {
    sessions: sessions.map((s) => ({ id: s.id, createdAt: s.createdAt.getTime(), expiresAt: s.expiresAt.getTime(), current: s.tokenHash === mine })),
    // Ключи — хеши IP и email, сами адреса не хранятся.
    locks: locks.map((l) => ({ key: l.key, kind: l.key.split(":")[0], failures: l.failures, lockedUntil: l.lockedUntil?.getTime() ?? null, windowStart: l.windowStart.getTime() })),
  };
}

export async function adminEndOtherSessions(currentToken: string) {
  const r = await prisma.adminSession.deleteMany({ where: { tokenHash: { not: hashSecret(currentToken) } } });
  return { ended: r.count };
}

export async function adminClearLock(key: unknown) {
  if (typeof key !== "string" || key.length > 200) throw new HttpError(400, "Неверный ключ");
  await prisma.authThrottle.deleteMany({ where: { key } });
  return { ok: true };
}
