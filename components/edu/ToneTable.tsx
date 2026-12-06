"use client";
import { Card } from "@/components/ui";
import { TONE_CONTOURS } from "@/lib/edu/pinyin";
import { SpeakButton, ToneContour } from "./bits";

const SAMPLES: Record<number, { py: string; hz: string; ru: string }> = {
  1: { py: "mā", hz: "妈", ru: "мама" },
  2: { py: "má", hz: "麻", ru: "конопля" },
  3: { py: "mǎ", hz: "马", ru: "лошадь" },
  4: { py: "mà", hz: "骂", ru: "ругать" },
  5: { py: "ma", hz: "吗", ru: "вопросительная частица" },
};

/** Визуализация тонов: контур по шкале Чао + озвучка (голос устройства). */
export function ToneTable() {
  return (
    <Card className="p-3 grid gap-2">
      {[1, 2, 3, 4, 5].map((t) => {
        const c = TONE_CONTOURS[t];
        const s = SAMPLES[t];
        return (
          <div key={t} className="flex items-center gap-3">
            <ToneContour tone={t} size={48} />
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold" style={{ color: c.color }}>
                {c.name} {c.chao !== "—" ? `(${c.chao})` : ""}
              </div>
              <div className="text-[12px] text-muted">{c.tip}</div>
            </div>
            <div className="text-center">
              <div className="text-[20px] leading-none">{s.hz}</div>
              <div className="text-[11px] text-muted">{s.py}</div>
            </div>
            <SpeakButton text={s.hz} lang="zh" label="" />
          </div>
        );
      })}
      <div className="text-[11px] text-faint">Озвучка — голос вашего устройства. Произношение приложение не оценивает: сравнивайте на слух и записывайте себя.</div>
    </Card>
  );
}
