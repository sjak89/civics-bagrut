import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { PageHeader } from "@/components/shared/page-header";
import { routes } from "@/config/navigation";
import { ConceptCard } from "@/features/materials/concept-card";
import { countLabel } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "בסיס הידע שלי" };

export default async function KnowledgeChapterPage({
  params,
}: PageProps<"/materials/knowledge/[chapterId]">) {
  const { chapterId } = await params;
  const id = chapterId === "other" ? null : chapterId;
  const [chapters, concepts] = await Promise.all([
    services.materials.getKnowledgeChapters(),
    services.materials.getKnowledge(id),
  ]);
  const chapter = chapters.find((item) => item.id === id);
  if (!chapter) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={routes.knowledge}>לכל הפרקים</BackLink>
      <PageHeader
        title={chapter.title}
        description={`${countLabel(concepts.length, "מושג אחד", "מושגים")} מתוך הקבצים שלך.`}
      />
      {concepts.map((concept) => (
        <ConceptCard key={concept.id} concept={concept} />
      ))}
    </div>
  );
}
