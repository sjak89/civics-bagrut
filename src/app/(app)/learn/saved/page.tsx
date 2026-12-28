import { Bookmark, Highlighter } from "lucide-react";
import type { Metadata } from "next";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { services } from "@/services";

export const metadata: Metadata = { title: "סימניות והדגשות" };

export default async function SavedPage() {
  const lessons = await services.lessons.getSaved();
  return (
    <div className="space-y-6">
      <BackLink href={routes.learn}>למרכז הלמידה</BackLink>
      <PageHeader inBar title="סימניות והדגשות" description="כל מה שסימנת בשיעורים, במקום אחד." />
      {lessons.length === 0 && (
        <Card>
          <EmptyState
            title="עוד לא סימנת כלום"
            text="בתוך שיעור אפשר לשמור סימנייה ליד כל פסקה, או לסמן מילים ולהדגיש אותן."
            link={{ href: routes.learn, label: "לשיעורים" }}
          />
        </Card>
      )}
      {lessons.map((lesson) => (
        <Card key={lesson.lessonId} className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">{lesson.title}</h2>
          <ul className="mt-2 divide-y">
            {lesson.marks.map((mark) => {
              const Icon = mark.kind === "bookmark" ? Bookmark : Highlighter;
              return (
                <li key={mark.id}>
                  {/* A plain link, so that the browser jumps to the paragraph and marks it. */}
                  <a
                    href={routes.lesson(lesson.chapterId, lesson.lessonId, mark.blockId)}
                    className="-mx-2 flex min-h-12 items-start gap-3 rounded-md px-2 py-3 transition-colors hover:bg-accent"
                  >
                    <Icon
                      className="mt-1 size-4 shrink-0 text-primary"
                      aria-label={mark.kind === "bookmark" ? "סימנייה" : "הדגשה"}
                    />
                    <span className="line-clamp-3 leading-relaxed">{mark.text}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </div>
  );
}
