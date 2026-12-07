"use client";
import { useEffect, useState } from "react";
import { BackHeader } from "@/components/edu/BackHeader";
import { Card, Group, Row, Segmented, SectionTitle, Toggle, useToast } from "@/components/ui";
import { DEFAULT_LEARNING, getLearningSettings, updateLearningSettings } from "@/lib/client/edu";
import { hasVoice, recognitionSupported } from "@/lib/client/speech";
import { SpeakButton } from "@/components/edu/bits";
import type { LearningSettings } from "@/lib/types";
import type { Lang } from "@/lib/edu/types";

const NOTIFY_LABELS: Record<string, string> = {
  english: "English",
  turkish: "Турецкий",
  chinese: "Китайский",
  math: "Математика",
  cpp: "C++",
  vocab: "Повторение слов",
  errors: "Журнал ошибок",
  report: "Воскресный отчёт",
};

export default function LearningSettingsPage() {
  const [s, setS] = useState<LearningSettings | null>(null);
  const [voices, setVoices] = useState<Record<Lang, boolean | null>>({ en: null, tr: null, zh: null });
  const [mic, setMic] = useState<boolean | null>(null);
  const toast = useToast();
  useEffect(() => {
    getLearningSettings().then(setS);
    (["en", "tr", "zh"] as Lang[]).forEach((l) => hasVoice(l).then((v) => setVoices((p) => ({ ...p, [l]: v }))));
    setMic(recognitionSupported());
  }, []);
  if (!s) return null;
  const save = async (c: Partial<LearningSettings>) => {
    const next = { ...s, ...c };
    setS(next);
    await updateLearningSettings(c);
  };
  return (
    <div className="pb-8">
      <BackHeader title="Настройки обучения" />
      <div className="px-4">
        <SectionTitle>Объяснения</SectionTitle>
        <Card className="p-4">
          <div className="text-[14px] mb-2">Язык объяснений по умолчанию</div>
          <Segmented
            value={s.explainLang}
            onChange={(v) => save({ explainLang: v })}
            options={[
              { value: "ru", label: "Русский" },
              { value: "ky", label: "Кыргызча (кратко)" },
            ]}
          />
          <div className="text-[12px] text-faint mt-2">Кыргызские объяснения — краткие; полное объяснение всегда доступно на русском в уроке.</div>
        </Card>

        <SectionTitle>Голос и речь</SectionTitle>
        <Card className="p-4">
          <div className="flex justify-between text-[14px]">
            <span>Скорость озвучки</span>
            <span className="tabular text-muted">{s.ttsRate.toFixed(2)}×</span>
          </div>
          <input type="range" min={0.5} max={1.2} step={0.05} value={s.ttsRate} onChange={(e) => setS({ ...s, ttsRate: Number(e.target.value) })} onPointerUp={() => save({ ttsRate: s.ttsRate })} onBlur={() => save({ ttsRate: s.ttsRate })} className="w-full mt-2 accent-[var(--accent)]" />
          <div className="grid gap-2 mt-3">
            {(
              [
                ["en", "English", "Hello! How are you today?"],
                ["tr", "Türkçe", "Merhaba! Nasılsın?"],
                ["zh", "中文", "你好！你好吗？"],
              ] as [Lang, string, string][]
            ).map(([l, name, sample]) => (
              <div key={l} className="flex items-center gap-2">
                <span className="text-[14px] flex-1">
                  {name}: {voices[l] === null ? "проверка…" : voices[l] ? "голос есть" : <span className="text-danger">голос не найден на устройстве</span>}
                </span>
                <SpeakButton text={sample} lang={l} rate={s.ttsRate} label="Тест" />
              </div>
            ))}
          </div>
          <div className="text-[12px] text-faint mt-3">
            Распознавание речи: {mic ? "поддерживается браузером (нужен интернет и доступ к микрофону)" : "не поддерживается этим браузером"}. Приложение показывает распознанный текст и не оценивает произношение.
          </div>
        </Card>

        <SectionTitle>Китайский</SectionTitle>
        <Group>
          <Row title="Показывать pinyin" right={<Toggle checked={s.showPinyin} onChange={(v) => save({ showPinyin: v })} label="Показывать pinyin" />} />
        </Group>

        <SectionTitle>Словарь</SectionTitle>
        <Card className="p-4">
          <div className="flex justify-between text-[14px]">
            <span>Новых слов в день</span>
            <span className="tabular text-muted">{s.dailyNewWords}</span>
          </div>
          <input type="range" min={0} max={40} step={1} value={s.dailyNewWords} onChange={(e) => setS({ ...s, dailyNewWords: Number(e.target.value) })} onPointerUp={() => save({ dailyNewWords: s.dailyNewWords })} onBlur={() => save({ dailyNewWords: s.dailyNewWords })} className="w-full mt-2 accent-[var(--accent)]" />
        </Card>

        <SectionTitle>Уведомления по предметам</SectionTitle>
        <Group>
          {Object.keys(DEFAULT_LEARNING.subjectNotify).map((k) => (
            <Row
              key={k}
              title={NOTIFY_LABELS[k] ?? k}
              right={
                <Toggle
                  checked={s.subjectNotify[k] !== false}
                  onChange={(v) => {
                    void save({ subjectNotify: { ...s.subjectNotify, [k]: v } });
                    toast({ text: "Сохранено — сервер учтёт после синхронизации", kind: "info" });
                  }}
                  label={NOTIFY_LABELS[k] ?? k}
                />
              }
            />
          ))}
        </Group>
        <div className="text-[12px] text-faint mt-2 px-1">Общие уведомления включаются в «Настройках». Здесь — отдельно по предметам: выключенный предмет не присылает напоминания о занятиях.</div>
      </div>
    </div>
  );
}
