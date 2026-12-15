import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { HttpError } from "./auth";
import { lessonSchema, passageSchema, questionSchema, sectionSchema, subjectSchema, testSchema, topicSchema } from "../ort/types";

/**
 * Администрирование учебного контента ОРТ. Доступ — по секрету ORT_ADMIN_SECRET (заголовок X-Admin-Secret).
 * Администратор работает только с общим контентом; личные данные учеников здесь недоступны.
 * Удаление контента не предусмотрено (кроме изображений): записи скрываются флагом published,
 * чтобы не потерять историю попыток, ссылающихся на задания.
 */

export function requireAdmin(req: Request) {
  const expected = process.env.ORT_ADMIN_SECRET?.trim();
  if (!expected || expected.length < 16) throw new HttpError(503, "Админ-панель выключена: задайте переменную окружения ORT_ADMIN_SECRET (не короче 16 символов).");
  const got = req.headers.get("x-admin-secret")?.trim() ?? "";
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(got).digest();
  if (!got || !timingSafeEqual(a, b)) throw new HttpError(401, "Неверный секрет администратора");
}

export const ADMIN_ENTITIES = ["subject", "section", "topic", "lesson", "question", "passage", "test", "asset"] as const;
export type AdminEntity = (typeof ADMIN_ENTITIES)[number];

const MODEL = { subject: "ortSubject", section: "ortSection", topic: "ortTopic", lesson: "ortLesson", question: "ortQuestion", passage: "ortPassage", test: "ortTest", asset: "ortAsset" } as const;

/* eslint-disable @typescript-eslint/no-explicit-any */
const delegate = (e: AdminEntity) => (prisma as any)[MODEL[e]];
/* eslint-enable @typescript-eslint/no-explicit-any */

const fmt = (err: z.ZodError) => err.issues.map((i) => `${i.path.join(".") || "запись"}: ${i.message}`).join("; ");

export async function adminList(entity: AdminEntity, filter: { subjectId?: string | null; topicId?: string | null; id?: string | null }) {
  if (entity === "asset") {
    const rows = await prisma.ortAsset.findMany({ select: { id: true, mime: true, size: true, caption: true, createdAt: true }, orderBy: { createdAt: "desc" } });
    return rows.map((r) => ({ ...r, createdAt: r.createdAt.getTime() }));
  }
  const where: Record<string, unknown> = {};
  if (filter.id) where.id = filter.id;
  if (filter.subjectId && entity !== "subject") where.subjectId = filter.subjectId;
  if (filter.topicId && (entity === "lesson" || entity === "question")) where.topicId = filter.topicId;
  const rows: Record<string, unknown>[] = await delegate(entity).findMany({ where, orderBy: entity === "question" || entity === "passage" ? { id: "asc" } : [{ sortOrder: "asc" }, { id: "asc" }], take: 2000 });
  return rows.map((r) => toEditable(entity, r));
}

/** Запись базы → форма для редактирования (та же, что принимает adminSave). */
function toEditable(entity: AdminEntity, r: Record<string, unknown>) {
  const meta = { origin: r.origin, editedAt: r.editedAt instanceof Date ? r.editedAt.getTime() : null, updatedAt: r.updatedAt instanceof Date ? r.updatedAt.getTime() : null };
  const { contentHash: _h, origin: _o, editedAt: _e, updatedAt: _u, langs: _l, ...rest } = r;
  void _h; void _o; void _e; void _u; void _l;
  if (entity === "test") {
    const { config, ...t } = rest as Record<string, unknown> & { config: Record<string, unknown> };
    return { data: { ...t, ...(config ?? {}) }, meta };
  }
  return { data: rest, meta };
}

async function exists(model: string, id: string | null | undefined): Promise<boolean> {
  if (!id) return false;
  /* eslint-disable @typescript-eslint/no-explicit-any */
  return !!(await (prisma as any)[model].findUnique({ where: { id }, select: { id: true } }));
  /* eslint-enable @typescript-eslint/no-explicit-any */
}

/** Создание или изменение записи с проверкой схемы и связей. Изменённые записи seed больше не перезаписывает. */
export async function adminSave(entity: AdminEntity, raw: unknown) {
  const now = new Date();
  const stamp = async (id: string, data: Record<string, unknown>) => {
    const d = delegate(entity);
    const prev = await d.findUnique({ where: { id }, select: { id: true } });
    if (prev) await d.update({ where: { id }, data: { ...data, editedAt: now } });
    else await d.create({ data: { id, ...data, origin: "admin", editedAt: now } });
    return { id, created: !prev };
  };
  switch (entity) {
    case "subject": {
      const r = subjectSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      const { id, ...data } = r.data;
      return stamp(id, data);
    }
    case "section": {
      const r = sectionSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      if (!(await exists("ortSubject", r.data.subjectId))) throw new HttpError(400, `Нет направления ${r.data.subjectId}`);
      const { id, ...data } = r.data;
      return stamp(id, data);
    }
    case "topic": {
      const r = topicSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      const sec = await prisma.ortSection.findUnique({ where: { id: r.data.sectionId } });
      if (!sec || sec.subjectId !== r.data.subjectId) throw new HttpError(400, "Раздел не найден или относится к другому направлению");
      if (r.data.prerequisites.includes(r.data.id)) throw new HttpError(400, "Тема не может быть предпосылкой самой себе");
      const found = await prisma.ortTopic.count({ where: { id: { in: r.data.prerequisites } } });
      if (found !== r.data.prerequisites.length) throw new HttpError(400, "Одна из тем-предпосылок не найдена");
      const { id, ...data } = r.data;
      return stamp(id, data);
    }
    case "lesson": {
      const r = lessonSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      if (!(await exists("ortTopic", r.data.topicId))) throw new HttpError(400, `Нет темы ${r.data.topicId}`);
      for (const lang of ["ru", "ky"] as const) {
        const b = r.data.body[lang];
        b?.practice.forEach((p, i) => {
          if (p.correct >= p.options.length) throw new HttpError(400, `body.${lang}.practice.${i}: верный ответ вне списка вариантов`);
        });
        for (const v of b?.visuals ?? []) if (v.type === "image" && !(await exists("ortAsset", v.assetId))) throw new HttpError(400, `Нет изображения ${v.assetId}`);
      }
      const { id, ...data } = r.data;
      return stamp(id, { ...data, body: data.body as never });
    }
    case "passage": {
      const r = passageSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      if (!(await exists("ortSubject", r.data.subjectId))) throw new HttpError(400, `Нет направления ${r.data.subjectId}`);
      const { id, ...data } = r.data;
      return stamp(id, data);
    }
    case "question": {
      const r = questionSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      const t = await prisma.ortTopic.findUnique({ where: { id: r.data.topicId } });
      if (!t || t.sectionId !== r.data.sectionId || t.subjectId !== r.data.subjectId) throw new HttpError(400, "Тема не найдена или не соответствует разделу и направлению");
      if (r.data.passageId && !(await exists("ortPassage", r.data.passageId))) throw new HttpError(400, `Нет текста ${r.data.passageId}`);
      const { id, ...data } = r.data;
      const langs = (Object.keys(data.text) as (keyof typeof data.text)[]).filter((k) => data.text[k]);
      return stamp(id, { ...data, langs, text: data.text as never });
    }
    case "test": {
      const r = testSchema.safeParse(raw);
      if (!r.success) throw new HttpError(400, fmt(r.error));
      if (r.data.subjectId && !(await exists("ortSubject", r.data.subjectId))) throw new HttpError(400, `Нет направления ${r.data.subjectId}`);
      for (const p of r.data.parts) {
        if (p.sectionId && !(await exists("ortSection", p.sectionId))) throw new HttpError(400, `Нет раздела ${p.sectionId}`);
        if (p.subjectId && !(await exists("ortSubject", p.subjectId))) throw new HttpError(400, `Нет направления ${p.subjectId}`);
        if (p.questionIds?.length) {
          const n = await prisma.ortQuestion.count({ where: { id: { in: p.questionIds } } });
          if (n !== new Set(p.questionIds).size) throw new HttpError(400, `Часть «${p.titleRu}»: не все задания найдены`);
        }
      }
      const { id, descriptionRu, descriptionKy, parts, minutes, passPct, ...rest } = r.data;
      return stamp(id, { ...rest, config: { descriptionRu, descriptionKy, parts, minutes, passPct } as never });
    }
    case "asset":
      throw new HttpError(400, "Изображения загружаются отдельным действием upload");
  }
}

export async function adminPublish(entity: AdminEntity, id: string, published: boolean) {
  if (entity === "asset") throw new HttpError(400, "У изображений нет публикации");
  const d = delegate(entity);
  if (!(await d.findUnique({ where: { id }, select: { id: true } }))) throw new HttpError(404, "Запись не найдена");
  await d.update({ where: { id }, data: { published, editedAt: new Date() } });
  return { id, published };
}

const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
export const MAX_ASSET_BYTES = 1_000_000;

/** Проверка сигнатуры файла: тип определяется по содержимому, а не по заявленному mime. */
function sniff(buf: Buffer): string | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (buf.length > 6 && /^GIF8[79]a$/.test(buf.subarray(0, 6).toString("ascii"))) return "image/gif";
  return null;
}

export async function adminUpload(raw: unknown) {
  const r = z.object({ base64: z.string().max(Math.ceil(MAX_ASSET_BYTES * 1.4)), caption: z.string().max(300).default("") }).safeParse(raw);
  if (!r.success) throw new HttpError(400, fmt(r.error));
  const buf = Buffer.from(r.data.base64, "base64");
  if (!buf.length || buf.length > MAX_ASSET_BYTES) throw new HttpError(413, "Изображение должно быть не больше 1 МБ");
  const mime = sniff(buf);
  if (!mime || !ALLOWED_MIME.has(mime)) throw new HttpError(415, "Поддерживаются PNG, JPEG, WebP и GIF");
  const id = `img-${randomUUID().slice(0, 8)}`;
  await prisma.ortAsset.create({ data: { id, mime, data: buf, size: buf.length, caption: r.data.caption } });
  return { id, mime, size: buf.length };
}

export async function adminDeleteAsset(id: string) {
  const used = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM "OrtLesson" WHERE body::text LIKE ${"%" + id + "%"} LIMIT 1`;
  if (used.length) throw new HttpError(409, `Изображение используется в уроке ${used[0].id}`);
  await prisma.ortAsset.delete({ where: { id } }).catch(() => {
    throw new HttpError(404, "Изображение не найдено");
  });
  return { id, deleted: true };
}

/** Сводка наполнения банка: сколько опубликованных заданий по разделам и сколько нужно тестам. */
export async function adminBankSummary() {
  const [bySection, tests] = await Promise.all([
    prisma.ortQuestion.groupBy({ by: ["sectionId"], where: { published: true }, _count: { _all: true } }),
    prisma.ortTest.findMany({ where: { published: true }, select: { id: true, titleRu: true, config: true, verified: true, year: true } }),
  ]);
  return {
    sections: Object.fromEntries(bySection.map((s) => [s.sectionId, s._count._all])),
    tests: tests.map((t) => {
      const c = (t.config ?? {}) as { parts?: { count: number }[] };
      return { id: t.id, titleRu: t.titleRu, need: (c.parts ?? []).reduce((s, p) => s + p.count, 0), verified: t.verified, year: t.year };
    }),
  };
}
