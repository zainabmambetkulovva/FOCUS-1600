import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLang, forRussianVoice, rankVoices, speechChunks } from "../lib/client/talk";

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

test("озвучка: текст делится на короткие части без потерь", () => {
  const text = "Пайыз деген эмне? Бул жүздөн бир бөлүк. " + "Мисалы сөз ".repeat(60) + "Түшүндүңбү?";
  const parts = speechChunks(text);
  assert.ok(parts.length > 1 && parts.every((p) => p.length <= 172));
  assert.equal(parts.join(" ").replace(/\s+/g, ""), text.replace(/\s+/g, ""));
});

test("озвучка: мужской голос раньше женского, для кыргызского есть запасной", () => {
  const voices = [v("Google русский", "ru-RU", false), v("Microsoft Irina", "ru-RU"), v("Microsoft Pavel", "ru-RU"), v("Daulet", "kk-KZ", false)];
  assert.equal(rankVoices(voices, "ru")[0].name, "Microsoft Pavel");
  assert.equal(rankVoices(voices, "ky")[0].name, "Daulet");
  assert.equal(rankVoices(voices.slice(0, 3), "ky")[0].name, "Microsoft Pavel");
  assert.equal(rankVoices(voices, "tr").length, 0);
});

test("озвучка: кыргызские буквы заменяются только для русского голоса", () => {
  assert.equal(detectLang("Бүгүн эмне жөнүндө?"), "ky");
  assert.equal(forRussianVoice("Жөнөкөй сүйлөңүз"), "Жонокой суйлонуз");
});
