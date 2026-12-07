import { notFound } from "next/navigation";
import { SUBJECTS, isSubjectId } from "@/lib/edu/catalog";
import { SubjectView } from "@/components/edu/SubjectView";

export const dynamicParams = false;

export function generateStaticParams() {
  return SUBJECTS.map((s) => ({ subject: s.id }));
}

export default async function SubjectPage({ params }: { params: Promise<{ subject: string }> }) {
  const { subject } = await params;
  if (!isSubjectId(subject)) notFound();
  return <SubjectView subject={subject} />;
}
