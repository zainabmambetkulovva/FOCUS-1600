"use client";
import { BackHeader } from "@/components/edu/BackHeader";
import { ErrorJournal } from "@/components/edu/ErrorJournal";

export default function ErrorsPage() {
  return (
    <div className="pb-8">
      <BackHeader title="Журнал ошибок" sub="Все предметы" />
      <div className="px-4">
        <ErrorJournal />
      </div>
    </div>
  );
}
