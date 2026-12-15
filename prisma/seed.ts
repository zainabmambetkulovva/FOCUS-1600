/**
 * Seed (идемпотентен, запускается при каждом деплое):
 *  1) системные пресеты четырёх режимов дня (A, B, C, D);
 *  2) каталог учебной программы из lib/edu/content: предметы, уровни, модули, уроки, задания, тесты,
 *     формулы, банк задач, иероглифы. Записи обновляются только при изменении contentHash.
 *     Уроки, исчезнувшие из программы, не удаляются (archived = true) — прогресс пользователя сохраняется.
 * Личные данные устройства создаёт клиент и синхронизирует в Neon.
 */
import { createHash } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_TEMPLATES, templateItemsAsMinutes } from "../lib/defaults";
import { SUBJECTS, allAssessmentDefs, exerciseId } from "../lib/edu/catalog";
import { MATH_BANK, MATH_FORMULAS } from "../lib/edu/content/math-bank";
import { CHARS } from "../lib/edu/content/chinese";
import { ORT_LESSONS, ORT_PASSAGES, ORT_QUESTIONS, ORT_SECTIONS, ORT_SUBJECTS, ORT_TESTS, ORT_TOPICS, validateOrtContent } from "../lib/ort/content";
import { lessonSchema, passageSchema, questionSchema, sectionSchema, subjectSchema, testSchema, topicSchema } from "../lib/ort/types";

const prisma = new PrismaClient();
const hash = (v: unknown) => createHash("sha1").update(JSON.stringify(v)).digest("hex");
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;

/** Внешняя (до приложения) письменная диагностика турецкого — запись каталога для честной истории попыток. */
const EXTRA_ASSESSMENTS = [
  {
    id: "tr-initial-written",
    subjectId: "turkish",
    lessonId: null,
    kind: "diagnostic",
    title: "Начальная письменная диагностика (до приложения)",
    week: null,
    passPct: 0,
    timeLimitSec: null,
    config: { note: "8 письменных заданий: 2 полностью верно, 5 частично, 1 неверно. Аудирование и говорение не проверялись." },
  },
];

async function seedPresets() {
  for (const [index, t] of DEFAULT_TEMPLATES.entries()) {
    const id = `preset-${t.code}`;
    const data = {
      code: t.code,
      name: t.name,
      description: t.description,
      color: t.color,
      hasSchool: t.hasSchool,
      hasWork: t.hasWork,
      isWeekend: t.isWeekend,
      sortOrder: index,
      isPreset: true,
    };
    await prisma.scheduleTemplate.upsert({ where: { id }, create: { id, deviceId: null, ...data }, update: data });
    const items = templateItemsAsMinutes(t);
    await prisma.scheduleItem.deleteMany({ where: { templateId: id } });
    await prisma.scheduleItem.createMany({
      data: items.map((it, i) => ({ id: `${id}-${String(i).padStart(2, "0")}`, deviceId: null, templateId: id, ...it })),
    });
    console.log(`Режим ${t.code}: ${items.length} пунктов`);
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Синхронизация таблицы каталога по contentHash: создаёт новые, обновляет изменённые, остальное не трогает. */
async function syncTable(model: string, rows: ({ id: string } & Record<string, unknown>)[]) {
  const delegate = (prisma as any)[model];
  const existing: { id: string; contentHash: string }[] = await delegate.findMany({ select: { id: true, contentHash: true } });
  const have = new Map(existing.map((r) => [r.id, r.contentHash]));
  const withHash = rows.map((r) => ({ ...r, contentHash: hash(r) }));
  const fresh = withHash.filter((r) => !have.has(r.id));
  const changed = withHash.filter((r) => have.has(r.id) && have.get(r.id) !== r.contentHash);
  for (let i = 0; i < fresh.length; i += 500) await delegate.createMany({ data: fresh.slice(i, i + 500), skipDuplicates: true });
  for (const r of changed) {
    const { id, ...data } = r;
    await delegate.update({ where: { id }, data });
  }
  console.log(`${model}: +${fresh.length} новых, ${changed.length} обновлено, ${withHash.length - fresh.length - changed.length} без изменений`);
  return new Set(withHash.map((r) => r.id));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function seedCatalog() {
  const subjects = SUBJECTS.map((s, i) => ({ id: s.id, title: s.titleRu, icon: s.icon, color: s.color, startLevel: s.startLevel, targetLevel: s.targetLevel, sortOrder: i }));
  const levels: { id: string; subjectId: string; code: string; title: string; description: string; sortOrder: number }[] = [];
  const modules: { id: string; subjectId: string; levelId: string; title: string; description: string; sortOrder: number }[] = [];
  const lessons: Record<string, unknown>[] = [];
  const exercises: Record<string, unknown>[] = [];
  for (const s of SUBJECTS) {
    let order = 0;
    s.levels.forEach((lv, li) => {
      const levelId = `${s.id}:${lv.code}`;
      levels.push({ id: levelId, subjectId: s.id, code: lv.code, title: lv.title, description: lv.description, sortOrder: li });
      lv.modules.forEach((m, mi) => {
        modules.push({ id: m.id, subjectId: s.id, levelId, title: m.title, description: m.description, sortOrder: li * 100 + mi });
        for (const l of m.lessons) {
          const { practice, quiz, ...content } = l;
          lessons.push({
            id: l.id,
            subjectId: s.id,
            moduleId: m.id,
            week: l.week,
            sortOrder: order++,
            title: l.title,
            kind: l.kind ?? "lesson",
            tags: l.tags ?? [],
            content: json(content),
            archived: false,
          });
          (["practice", "quiz"] as const).forEach((section) => {
            (section === "practice" ? practice : quiz).forEach((ex, i) => {
              exercises.push({ id: exerciseId(l.id, section, i), lessonId: l.id, section, kind: ex.kind, skill: ex.skill ?? null, difficulty: ex.difficulty ?? null, data: json(ex) });
            });
          });
        }
      });
    });
  }

  await syncTable("subject", subjects);
  await syncTable("educationLevel", levels);
  await syncTable("educationModule", modules);
  const lessonIds = await syncTable("lesson", lessons as never);
  // Уроки, которых больше нет в программе, архивируются (прогресс по ним сохраняется).
  const archived = await prisma.lesson.updateMany({ where: { id: { notIn: [...lessonIds] }, archived: false }, data: { archived: true } });
  if (archived.count) console.log(`lesson: ${archived.count} архивировано`);
  await syncTable("exercise", exercises as never);

  const assessments = [
    ...allAssessmentDefs().map((a) => ({
      id: a.id,
      subjectId: a.subject,
      lessonId: a.lessonId ?? null,
      kind: a.kind,
      title: a.title,
      week: a.week ?? null,
      passPct: a.passPct,
      timeLimitSec: a.timeLimitSec ?? null,
      config: json({ description: a.description, items: a.items ?? [], fromLessons: a.fromLessons ?? [], sample: a.sample ?? null, diagnosticMap: a.diagnosticMap ?? null, disclaimer: a.disclaimer ?? null }),
    })),
    ...EXTRA_ASSESSMENTS.map((a) => ({ ...a, config: json(a.config) })),
  ];
  await syncTable("assessment", assessments);

  await syncTable(
    "mathFormula",
    MATH_FORMULAS.map((f) => ({ id: f.id, module: f.module, topic: f.topic, title: f.title, latex: f.latex, usage: f.usage, sat: f.sat })),
  );
  await syncTable(
    "mathQuestion",
    MATH_BANK.map((b) => ({ id: b.id, module: b.module, topic: b.ex.topic ?? "", difficulty: b.ex.difficulty ?? "easy", sat: b.sat, school: b.school, data: json(b.ex) })),
  );
  await syncTable(
    "chineseCharacter",
    CHARS.map((c) => ({ id: `zh-${c.char.codePointAt(0)!.toString(16)}`, char: c.char, pinyin: c.pinyin, meaning: c.meaning, hsk: 1, lessonId: c.lessonId })),
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Синхронизация таблицы ОРТ. Как syncTable, но записи, изменённые администратором (editedAt задан),
 * seed не перезаписывает, и ничего не удаляет.
 */
async function syncOrt(model: string, rows: ({ id: string } & Record<string, unknown>)[]) {
  const delegate = (prisma as any)[model];
  const existing: { id: string; contentHash: string; editedAt: Date | null }[] = await delegate.findMany({ select: { id: true, contentHash: true, editedAt: true } });
  const have = new Map(existing.map((r) => [r.id, r]));
  const withHash = rows.map((r) => ({ ...r, contentHash: hash(r) }));
  const fresh = withHash.filter((r) => !have.has(r.id));
  const changed = withHash.filter((r) => have.has(r.id) && !have.get(r.id)!.editedAt && have.get(r.id)!.contentHash !== r.contentHash);
  const kept = withHash.filter((r) => have.get(r.id)?.editedAt).length;
  for (let i = 0; i < fresh.length; i += 500) await delegate.createMany({ data: fresh.slice(i, i + 500), skipDuplicates: true });
  for (const r of changed) {
    const { id, ...data } = r;
    await delegate.update({ where: { id }, data });
  }
  console.log(`${model}: +${fresh.length} новых, ${changed.length} обновлено, ${kept} изменены администратором (не тронуты)`);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function seedOrt() {
  const problems = validateOrtContent();
  if (problems.length) throw new Error(`Контент ОРТ не прошёл проверку:\n${problems.join("\n")}`);
  await syncOrt("ortSubject", ORT_SUBJECTS.map((s) => subjectSchema.parse(s)));
  await syncOrt("ortSection", ORT_SECTIONS.map((s) => sectionSchema.parse(s)));
  await syncOrt("ortTopic", ORT_TOPICS.map((t) => topicSchema.parse(t)));
  await syncOrt("ortPassage", ORT_PASSAGES.map((p) => passageSchema.parse(p)));
  await syncOrt(
    "ortLesson",
    ORT_LESSONS.map((l) => {
      const v = lessonSchema.parse(l);
      return { ...v, body: json(v.body) };
    }),
  );
  await syncOrt(
    "ortQuestion",
    ORT_QUESTIONS.map((q) => {
      const v = questionSchema.parse(q);
      return { ...v, langs: Object.keys(v.text).filter((k) => v.text[k as keyof typeof v.text]), text: json(v.text) };
    }),
  );
  await syncOrt(
    "ortTest",
    ORT_TESTS.map((t) => {
      const v = testSchema.parse(t);
      const { descriptionRu, descriptionKy, parts, minutes, passPct, ...rest } = v;
      return { ...rest, config: json({ descriptionRu, descriptionKy, parts, minutes, passPct }) };
    }),
  );
}

async function main() {
  await seedPresets();
  await seedCatalog();
  await seedOrt();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
