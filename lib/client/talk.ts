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

type Lang = ReturnType<typeof detectLang>;
const FEMALE = /female|woman|женск|milena|alena|alina|katya|ekaterina|irina|svetlana|dariya|samantha|karen|victoria|zira|aria|jenny|ayse|ayşe|emel|yelda|aigul|tian|ting|mei|google русский|google türk/i;
const MALE = /\bmale\b|мужск|pavel|yuri|dmitry|maxim|daulet|daniel|david|mark|james|george|guy|tolga|ahmet|yunxi|kangkang/i;
/** Кыргызского голоса в браузерах почти нет, поэтому запасные — казахский, затем русский (слышен акцент). */
const VOICE_LANGS: Record<Lang, string[]> = { ky: ["ky", "kk", "ru"], ru: ["ru"], tr: ["tr"], zh: ["zh"], en: ["en"] };

/** Список голосов приходит асинхронно (особенно в Chrome и на Android) — ждём до 2 секунд. */
async function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  for (let i = 0; i < 20; i++) {
    const v = speechSynthesis.getVoices();
    if (v.length) return v;
    await new Promise((r) => setTimeout(r, 100));
  }
  return [];
}

/** Голоса по убыванию пригодности. Пол голоса браузер не сообщает, мужской определяем по имени. */
export function rankVoices(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice[] {
  const score = (v: SpeechSynthesisVoice) => (MALE.test(v.name) && !FEMALE.test(v.name) ? 4 : FEMALE.test(v.name) ? 0 : 2) + (v.localService ? 1 : 0);
  return VOICE_LANGS[lang].flatMap((code) => voices.filter((v) => v.lang.toLowerCase().startsWith(code)).sort((a, b) => score(b) - score(a)));
}

/** Русский голос не знает букв ң, ө, ү — заменяем ближайшими, иначе он их пропускает. */
export const forRussianVoice = (t: string) => t.replace(/ң/g, "н").replace(/Ң/g, "Н").replace(/ө/g, "о").replace(/Ө/g, "О").replace(/ү/g, "у").replace(/Ү/g, "У");

/** Делит ответ на короткие части: Chrome обрывает фразы длиннее ~15 секунд. */
export function speechChunks(text: string, max = 170): string[] {
  const out: string[] = [];
  for (const s of text.replace(/\s+/g, " ").match(/[^.!?…。！？]+[.!?…。！？]*\s*/g) ?? []) {
    for (let rest = s.trim(); rest; ) {
      let cut = rest.length;
      if (cut > max) {
        const sp = rest.lastIndexOf(" ", max);
        cut = sp > 0 ? sp : max;
      }
      const part = rest.slice(0, cut).trim();
      const last = out.length - 1;
      if (last >= 0 && out[last].length + part.length < max) out[last] += ` ${part}`;
      else out.push(part);
      rest = rest.slice(cut).trim();
    }
  }
  return out;
}

let run = 0;
let alive: SpeechSynthesisUtterance[] = []; // ссылка нужна: иначе Chrome удаляет фразу и onend не приходит

/**
 * Телефоны разрешают звук только из нажатия, а ответ ИИ приходит позже.
 * Беззвучная фраза в момент нажатия «открывает» озвучку для будущего ответа.
 */
export function unlockSpeech() {
  if (typeof speechSynthesis === "undefined") return;
  const u = new SpeechSynthesisUtterance(".");
  u.volume = 0;
  speechSynthesis.resume();
  speechSynthesis.speak(u);
}

/** Озвучивает текст. Завершается, когда звук действительно пошёл (true) или озвучить не удалось (false). */
export async function speak(text: string, onEnd?: () => void): Promise<boolean> {
  if (typeof speechSynthesis === "undefined") return false;
  const id = ++run;
  const voices = rankVoices(await loadVoices(), detectLang(text));
  for (const voice of voices.slice(0, 3)) {
    if (id !== run) return false;
    speechSynthesis.cancel();
    await new Promise((r) => setTimeout(r, 80)); // сразу после cancel() Chrome теряет новую фразу
    if (id !== run) return false;
    const parts = speechChunks(voice.lang.toLowerCase().startsWith("ru") ? forRussianVoice(text) : text);
    const started = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 3500);
      let done = false;
      const finish = () => {
        if (done || id !== run) return;
        done = true;
        onEnd?.();
      };
      let ok = false;
      alive = parts.map((p, i) => {
        const u = new SpeechSynthesisUtterance(p);
        u.voice = voice;
        u.lang = voice.lang;
        u.pitch = MALE.test(voice.name) ? 1 : 0.8;
        u.rate = 0.95;
        u.volume = 1;
        u.onstart = () => {
          ok = true;
          clearTimeout(timer);
          resolve(true);
        };
        u.onend = () => {
          if (i === parts.length - 1) finish();
        };
        u.onerror = () => {
          clearTimeout(timer);
          resolve(false);
          if (ok) finish();
        };
        return u;
      });
      speechSynthesis.resume();
      alive.forEach((u) => speechSynthesis.speak(u));
    });
    if (started) return true;
  }
  if (id === run) speechSynthesis.cancel();
  return false;
}
export const stopSpeaking = () => {
  run++;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
};
