"use client";
import { SubjectIcon } from "@/components/Icon3D";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, Pill, SectionTitle } from "@/components/ui";
import { BackHeader } from "@/components/edu/BackHeader";
import { Notice, useCatalog, useLang } from "@/components/ort/common";
import { tr } from "@/lib/client/ort";
import { t } from "@/lib/ort/i18n";

const GROUPS: { kinds: string[]; ru: string; ky: string }[] = [
  { kinds: ["diagnostic", "mini_diagnostic"], ru: "Диагностика", ky: "Диагностика" },
  { kinds: ["mock_main", "mock_state", "mock_subject"], ru: "Пробные экзамены", ky: "Сыноо экзамендери" },
  { kinds: ["subject", "section", "topic"], ru: "Тренировочные тесты", ky: "Машыгуу тесттери" },
];

export default function TestsPage() {
  const lang = useLang();
  const { catalog, loading } = useCatalog();
  return (
    <div className="pb-8">
      <BackHeader title={t(lang, "allTests")} sub={t(lang, "ort")} href="/ort" />
      <div className="px-4 mt-3">
        <Notice tone="warn">{lang === "ky" ? "Сыноо экзамендердин түзүлүшү ачык булактардан алынган жана ЦООМОнун брошюрасы менен салыштырыла элек. Админ аны текшерип «ырасталды» деп белгилей алат. ЖРТ-2027 параметрлери жарыялана элек." : "Структура пробных экзаменов взята из открытых источников и не сверена с брошюрой ЦООМО. Администратор может проверить её и отметить «подтверждено». Параметры ОРТ-2027 ещё не опубликованы."}</Notice>
        {!catalog && <div className="text-muted mt-3">{loading ? t(lang, "loading") : t(lang, "needInternet")}</div>}
        {catalog &&
          GROUPS.map((g) => {
            const list = catalog.tests.filter((x) => g.kinds.includes(x.kind));
            if (!list.length) return null;
            return (
              <div key={g.ru}>
                <SectionTitle>{lang === "ky" ? g.ky : g.ru}</SectionTitle>
                <div className="grid gap-2 -mt-1">
                  {list.map((x) => {
                    const sub = catalog.subjects.find((s) => s.id === x.subjectId);
                    return (
                      <Link key={x.id} href={`/ort/test?id=${x.id}`}>
                        <Card className="p-3.5 flex items-center gap-3">
                          <SubjectIcon icon={sub?.icon ?? "🎯"} size={36} />
                          <div className="flex-1 min-w-0">
                            <div className="text-[15px] font-semibold">{tr(lang, x)}</div>
                            <div className="text-[12px] text-muted">{x.count} {t(lang, "questions")}{x.minutes ? ` · ${x.minutes} ${t(lang, "min")}` : ""}{x.year ? ` · ${x.year}` : ""}</div>
                          </div>
                          {x.kind.startsWith("mock") && <Pill color={x.verified ? "#10B981" : "#F59E0B"}>{x.verified ? "✓" : "!"}</Pill>}
                          <ChevronRight size={16} className="text-muted" />
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        <div className="text-[12px] text-faint mt-4 px-1">{lang === "ky" ? "Тема жана бөлүм боюнча тесттер — ар бир теманын барагында." : "Тесты по темам и разделам — на странице каждой темы и направления."}</div>
      </div>
    </div>
  );
}
