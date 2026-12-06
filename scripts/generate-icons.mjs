// Генерирует PNG-иконки PWA из SVG (npm run icons).
import sharp from "sharp";
import { mkdirSync } from "node:fs";

mkdirSync("public/icons", { recursive: true });

const svg = (size, pad) => {
  const inner = size - pad * 2;
  const r = pad === 0 ? 0 : inner * 0.22;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#A78BFA"/><stop offset="0.55" stop-color="#8B5CF6"/><stop offset="1" stop-color="#6366F1"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.3" cy="0.2" r="0.9">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="#08090D"/>
  <rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="${r}" fill="url(#g)"/>
  <rect x="${pad}" y="${pad}" width="${inner}" height="${inner}" rx="${r}" fill="url(#glow)"/>
  <circle cx="${size / 2}" cy="${size / 2}" r="${inner * 0.3}" fill="none" stroke="#ffffff" stroke-opacity="0.25" stroke-width="${inner * 0.045}"/>
  <path d="M ${size / 2} ${size / 2 - inner * 0.3} A ${inner * 0.3} ${inner * 0.3} 0 1 1 ${size / 2 - inner * 0.3} ${size / 2}" fill="none" stroke="#ffffff" stroke-width="${inner * 0.045}" stroke-linecap="round"/>
  <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="${inner * 0.3}" fill="#ffffff">F</text>
</svg>`);
};

const out = [
  ["icon-192.png", 192, 0],
  ["icon-512.png", 512, 0],
  ["apple-touch-icon.png", 180, 0],
  ["maskable-512.png", 512, 52], // безопасная зона ~80%
];

for (const [name, size, pad] of out) {
  await sharp(svg(size, pad)).png().toFile(`public/icons/${name}`);
  console.log("✓", name);
}
