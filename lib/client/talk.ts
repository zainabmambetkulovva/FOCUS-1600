import { api, ApiError } from "./sync";
import { authHeader, getCreds } from "./device";

export interface TalkSessionRow { id: string; title: string; updatedAt: string; count: number }
export interface TalkMessageRow { id: string; role: "user" | "assistant"; content: string; mode: "text" | "voice"; createdAt: string }

export const talkStatus = () => api<{ configured: boolean; sessions: TalkSessionRow[] }>("/api/talk");
export const talkSend = (text: string, mode: "text" | "voice", sessionId?: string) => api<{ sessionId: string; reply: string }>("/api/talk", { method: "POST", body: JSON.stringify({ text, mode, sessionId }) });
export const talkGet = (id: string) => api<{ id: string; title: string; messages: TalkMessageRow[] }>(`/api/talk?session=${encodeURIComponent(id)}`);
export const talkDelete = (id: string) => api<{ ok: true }>(`/api/talk?session=${encodeURIComponent(id)}`, { method: "DELETE" });

export async function talkTranscribe(blob: Blob): Promise<{ text: string; language: string | null }> {
  const c = await getCreds();
  const form = new FormData();
  form.set("audio", new File([blob], blob.type.includes("mp4") ? "speech.mp4" : "speech.webm", { type: blob.type || "audio/webm" }));
  const res = await fetch("/api/talk/stt", { method: "POST", headers: { Authorization: authHeader(c) }, body: form, cache: "no-store" });
  const json = (await res.json().catch(() => null)) as { text?: string; language?: string | null; error?: string } | null;
  if (!res.ok || !json?.text) throw new ApiError(res.status, json?.error ?? `Ошибка ${res.status}`);
  return { text: json.text, language: json.language ?? null };
}

/** Язык текста по алфавиту — для выбора голоса озвучки. */
export function detectLang(text: string): "ky" | "ru" | "tr" | "zh" | "en" {
  if (/[\u4e00-\u9fff]/.test(text)) return "zh";
  if (/[а-яё]/i.test(text)) return /[ңөү]/i.test(text) ? "ky" : "ru";
  if (/[ğışİ]/i.test(text)) return "tr";
  return "en";
}

const SPEECH_LANG = { ky: "ky-KG", ru: "ru-RU", tr: "tr-TR", zh: "zh-CN", en: "en-US" } as const;
const FEMALE = /female|woman|женск|milena|alena|alina|katya|ekaterina|irina|svetlana|samantha|karen|victoria|zira|aria|jenny|ayse|ayşe|emel|yelda|tian|ting|mei/i;
const MALE = /\bmale\b|мужск|pavel|yuri|dmitry|maxim|daniel|david|mark|james|george|guy|tolga|ahmet|yunxi|kangkang|google/i;

/** Подбирает голос. Браузер не сообщает пол голоса, поэтому выбор мужского — по имени и лучшему из доступных. */
export function pickVoice(lang: keyof typeof SPEECH_LANG): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const code = SPEECH_LANG[lang].slice(0, 2);
  const pool = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(code));
  if (!pool.length) return null;
  return pool.find((v) => MALE.test(v.name) && !FEMALE.test(v.name)) ?? pool.find((v) => !FEMALE.test(v.name)) ?? pool[0];
}

/** Озвучивает текст. Возвращает false, если голоса для этого языка нет (тогда ответ показывается текстом). */
export function speak(text: string, onEnd?: () => void): boolean {
  if (typeof speechSynthesis === "undefined") return false;
  const lang = detectLang(text);
  const voice = pickVoice(lang);
  if (!voice) return false;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.pitch = 0.85;
  u.rate = 0.95;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  speechSynthesis.speak(u);
  return true;
}
export const stopSpeaking = () => {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
};
