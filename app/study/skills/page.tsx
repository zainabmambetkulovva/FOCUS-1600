"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { BackHeader } from "@/components/edu/BackHeader";
import { SkillList } from "@/components/edu/SkillList";
import { SectionTitle } from "@/components/ui";
import { db } from "@/lib/client/db";
import { live } from "@/lib/client/store";
import { SUBJECTS } from "@/lib/edu/catalog";
import { skillViews } from "@/lib/edu/progress";

export default function SkillsPage() {
  const rows = useLiveQuery(async () => live(await db().skillProgress.toArray()), []);
  return (
    <div className="pb-8">
      <BackHeader title="Навыки" sub="Только проверенные данные" />
      <div className="px-4">
        {rows &&
          SUBJECTS.map((s) => (
            <div key={s.id}>
              <SectionTitle>
                {s.icon} {s.titleRu}
              </SectionTitle>
              <SkillList views={skillViews(s.id, rows)} />
            </div>
          ))}
      </div>
    </div>
  );
}
