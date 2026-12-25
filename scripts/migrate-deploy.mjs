// Применяет миграции Prisma при сборке на Vercel. Бесплатная база Neon «засыпает» при простое,
// и первое подключение иногда не проходит (P1001/P1002/P1017). Повторяем несколько раз с паузой.
// Любая другая ошибка (например, неудачная миграция) останавливает сборку сразу — миграции не пропускаются.
import { spawnSync } from "node:child_process";

const TRANSIENT = /P1001|P1002|P1017|Can't reach database server|timed out/i;
const ATTEMPTS = 6;
const WAIT_MS = 10_000;

for (let i = 1; i <= ATTEMPTS; i++) {
  const r = spawnSync("npx", ["prisma", "migrate", "deploy"], { encoding: "utf8", shell: process.platform === "win32" });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  process.stdout.write(out);
  if (r.status === 0) process.exit(0);
  if (!TRANSIENT.test(out) || i === ATTEMPTS) process.exit(r.status ?? 1);
  console.log(`\n[migrate] база недоступна (попытка ${i} из ${ATTEMPTS}), повтор через ${WAIT_MS / 1000} с…\n`);
  await new Promise((res) => setTimeout(res, WAIT_MS));
}
