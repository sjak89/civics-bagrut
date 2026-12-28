import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import Link from "@/components/shared/link";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { countLabel } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "בסיס הידע שלי" };

export default async function KnowledgePage() {
  const chapters = await services.materials.getKnowledgeChapters();
  return (
    <div className="space-y-6">
      <BackLink href={routes.materials}>לחומרי הלימוד</BackLink>
      <PageHeader
        inBar
        title="בסיס הידע שלי"
        description="כל מה שנמצא בקבצים שלך, מאוחד לפי פרקי הבגרות ועם קישור למקור."
      />
      <Card className="overflow-hidden">
        {chapters.length > 0 ? (
          <ul className="divide-y">
            {chapters.map((chapter) => (
              <li key={chapter.id ?? "other"}>
                <Link
                  href={routes.knowledgeChapter(chapter.id)}
                  prefetch
                  className="flex min-h-16 items-center gap-4 px-5 py-4 transition-colors hover:bg-accent sm:px-6"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug font-medium">{chapter.title}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {countLabel(chapter.conceptCount, "מושג אחד", "מושגים")}
                    </span>
                  </span>
                  {chapter.conflictCount > 0 && (
                    <Badge variant="warning">
                      {countLabel(chapter.conflictCount, "סתירה אחת", "סתירות")}
                    </Badge>
                  )}
                  <ChevronLeft className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title="בסיס הידע עוד ריק"
            text="הוא נבנה מהקבצים שלך, אחרי שהניתוח שלהם מסתיים."
            link={{ href: routes.materials, label: "העלאת קבצים" }}
          />
        )}
      </Card>
    </div>
  );
}
