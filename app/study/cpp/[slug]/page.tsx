import { notFound } from "next/navigation";
import { CPP_CURRICULUM, cppContent } from "@/lib/cpp-curriculum";
import { CppTopicView } from "@/components/CppTopicView";

export function generateStaticParams() {
  return CPP_CURRICULUM.map((t) => ({ slug: t.slug }));
}

export const dynamicParams = false;

export default async function CppTopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!cppContent(slug)) notFound();
  return <CppTopicView slug={slug} />;
}
