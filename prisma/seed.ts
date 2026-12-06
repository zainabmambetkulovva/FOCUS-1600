/**
 * Seed: системные пресеты четырёх режимов дня (A, B, C, D).
 * Идемпотентен — безопасно запускать при каждом деплое.
 * Личные данные устройства (копии режимов, темы, привычки) создаёт клиент
 * при первом запуске и синхронизирует в Neon.
 */
import { PrismaClient } from "@prisma/client";
import { DEFAULT_TEMPLATES, templateItemsAsMinutes } from "../lib/defaults";

const prisma = new PrismaClient();

async function main() {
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
    await prisma.scheduleTemplate.upsert({
      where: { id },
      create: { id, deviceId: null, ...data },
      update: data,
    });
    const items = templateItemsAsMinutes(t);
    await prisma.scheduleItem.deleteMany({ where: { templateId: id } });
    await prisma.scheduleItem.createMany({
      data: items.map((it, i) => ({ id: `${id}-${String(i).padStart(2, "0")}`, deviceId: null, templateId: id, ...it })),
    });
    console.log(`Режим ${t.code}: ${items.length} пунктов`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
