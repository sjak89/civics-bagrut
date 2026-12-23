import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { Notice } from "@/components/shared/notice";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { pageName } from "@/features/materials/document-status";
import { services } from "@/services";

export const metadata: Metadata = { title: "הטקסט שנקרא מהקובץ" };

const methods = {
  native: null,
  ocr: "נקרא מתמונה",
  repaired: "המספרים תוקנו לפי תמונת העמוד",
} as const;

export default async function DocumentTextPage({
  params,
}: PageProps<"/materials/[documentId]/text">) {
  const { documentId } = await params;
  const [document, pages] = await Promise.all([
    services.materials.getDocument(documentId),
    services.materials.getPages(documentId),
  ]);
  if (!document) notFound();

  return (
    <div className="space-y-6">
      <BackLink href={routes.document(documentId)}>לעמוד הקובץ</BackLink>
      <PageHeader
        title="הטקסט שנקרא"
        description={`כל מה שנקרא מתוך ${document.title ?? document.fileName}, לפי הסדר.`}
      />
      {pages.length === 0 && (
        <Card>
          <EmptyState title="עוד לא נקרא טקסט" text="הוא יופיע כאן אחרי תחילת העיבוד." />
        </Card>
      )}
      {pages.map((page) => (
        <Card
          key={page.number}
          id={`page-${page.number}`}
          className="scroll-mt-24 p-5 target:border-primary sm:p-6"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-semibold">{pageName(page.label, page.number)}</h2>
            {methods[page.method] && <Badge variant="ai">{methods[page.method]}</Badge>}
          </div>
          {page.issue && (
            <Notice variant="error" className="mt-3">
              {page.issue}
            </Notice>
          )}
          <div className="mt-3 max-w-[75ch] leading-relaxed" dir="auto">
            {page.text ? (
              page.text.split("\n").map((line, index) =>
                line.startsWith("# ") ? (
                  <h3 key={index} className="mt-4 font-semibold first:mt-0">
                    {line.slice(2)}
                  </h3>
                ) : (
                  <p key={index} className="min-h-[0.75em]">
                    {line}
                  </p>
                ),
              )
            ) : (
              <p className="text-muted-foreground">אין כאן טקסט.</p>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
