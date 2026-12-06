"use client";
/**
 * Голос браузера (Web Speech API). Бесплатно и без серверов, но:
 * — набор голосов зависит от устройства (на iPhone турецкий и китайский голоса обычно есть, но могут отсутствовать);
 * — распознавание речи возвращает только текст и не оценивает произношение. Мы показываем текст как есть.
 */
import type { Lang } from "../edu/types";

export const LANG_TAG: Record<Lang, string> = { en: "en-US", tr: "tr-TR", zh: "zh-CN" };

export function ttsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function voicesNow(): SpeechSynthesisVoice[] {
  return ttsSupported() ? speechSynthesis.getVoices() : [];
}

/** Голоса загружаются асинхронно — ждём до 1,5 с. */
export async function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported()) return [];
  const v = voicesNow();
  if (v.length) return v;
  return new Promise((resolve) => {
    const done = () => resolve(voicesNow());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

export function voiceFor(lang: Lang, voices = voicesNow()): SpeechSynthesisVoice | undefined {
  const tag = LANG_TAG[lang].toLowerCase();
  const pref = lang.toLowerCase();
  return voices.find((v) => v.lang.toLowerCase() === tag) ?? voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(pref));
}

export async function hasVoice(lang: Lang): Promise<boolean> {
  return !!voiceFor(lang, await loadVoices());
}

/** Произнести текст. Возвращает false, если голоса для языка нет. */
export async function speak(text: string, lang: Lang, rate = 0.9): Promise<boolean> {
  if (!ttsSupported()) return false;
  const voices = await loadVoices();
  const voice = voiceFor(lang, voices);
  if (!voice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = Math.max(0.5, Math.min(1.3, rate));
  speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (ttsSupported()) speechSynthesis.cancel();
}

/* ---------- Распознавание речи ---------- */

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function recognitionCtor(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function recognitionSupported(): boolean {
  return !!recognitionCtor();
}

export interface Listener {
  stop(): void;
}

/**
 * Запустить распознавание. onText получает текущий текст (промежуточный и итоговый).
 * Ошибки возвращаются человекочитаемо (нет доступа к микрофону, нет сети и т. д.).
 */
export function listen(lang: Lang, onText: (text: string, final: boolean) => void, onEnd: (error?: string) => void): Listener | null {
  const Ctor = recognitionCtor();
  if (!Ctor) return null;
  const r = new Ctor();
  r.lang = LANG_TAG[lang];
  r.interimResults = true;
  r.continuous = true;
  r.maxAlternatives = 1;
  let finalText = "";
  let err: string | undefined;
  r.onresult = (e) => {
    let interim = "";
    finalText = "";
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) finalText += res[0].transcript;
      else interim += res[0].transcript;
    }
    onText((finalText + interim).trim(), !interim);
  };
  r.onerror = (e) => {
    err =
      e.error === "not-allowed" || e.error === "service-not-allowed"
        ? "Нет доступа к микрофону или распознаванию речи. Разрешите доступ в настройках браузера."
        : e.error === "network"
          ? "Распознавание речи требует интернет."
          : e.error === "no-speech"
            ? "Речь не услышана. Попробуйте ещё раз."
            : e.error === "language-not-supported"
              ? "Этот язык не поддерживается распознаванием на устройстве."
              : `Ошибка распознавания: ${e.error}`;
  };
  r.onend = () => onEnd(err);
  try {
    r.start();
  } catch {
    return null;
  }
  return { stop: () => r.stop() };
}
