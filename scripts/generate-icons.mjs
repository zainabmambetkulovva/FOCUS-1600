// Генерирует PNG-иконки PWA из головы Лори с логотипа BILORA (npm run icons).
import sharp from "sharp";
import { mkdirSync } from "node:fs";

mkdirSync("public/icons", { recursive: true });

const bg = (size) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DCE6FF"/></linearGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#g)"/>
</svg>`);

// Низ картинки обрезан — его закрывает тёмно-синяя «волна» цвета букв логотипа.
const wave = (size, y) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
  <path d="M0 ${y + size * 0.03} Q ${size / 2} ${y - size * 0.05} ${size} ${y + size * 0.03} V ${size} H0 Z" fill="#0B2A8F"/>
</svg>`);

// [файл, размер, доля ширины под Лори]; у maskable меньше — безопасная зона ~80%.
const out = [
  ["icon-192.png", 192, 0.9],
  ["icon-512.png", 512, 0.9],
  ["apple-touch-icon.png", 180, 0.86],
  ["maskable-512.png", 512, 0.72],
];

for (const [name, size, share] of out) {
  const head = await sharp("scripts/lori-head.png").resize({ width: Math.round(size * share) }).png().toBuffer();
  const { width, height } = await sharp(head).metadata();
  const top = Math.round((size - height) / 2);
  await sharp(bg(size))
    .composite([
      { input: head, left: Math.round((size - width) / 2), top },
      { input: wave(size, top + height - Math.round(size * 0.02)) },
    ])
    .png()
    .toFile(`public/icons/${name}`);
  console.log("✓", name);
}
