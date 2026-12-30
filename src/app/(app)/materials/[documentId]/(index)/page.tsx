import { Download, FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { routes } from "@/config/navigation";
import { DocumentActions } from "@/features/materials/document-actions";
import { DocumentStatusBadge, stepLabels } from "@/features/materials/document-status";
import { FactList } from "@/features/materials/fact-list";
import { SourceLink } from "@/features/materials/source-link";
import { countLabel, formatDate, formatFileSize } from "@/lib/format";
import { services } from "@/services";
import type { DocumentDetails, DocumentFact, FactKind } from "@/types/domain";

const languages: Record<string, string> = {
  he: "עברית",
  ar: "ערבית",
  en: "אנגלית",
  ru: "רוסית",
  mixed: "כמה שפות",
};
const pageCounts = {
  page: ["עמוד אחד", "עמודים"],
  slide: ["שקף אחד", "שקפים"],
  part: ["חלק אחד", "חלקים"],
} as const;
const kinds: { kind: FactKind; label: string }[] = [
  { kind: "definition", label: "הגדרות" },
  { kind: "example", label: "דוגמאות" },
  { kind: "explanation", label: "הסברים" },
  { kind: "fact", label: "עובדות" },
];

export async function generateMetadata({
  params,
}: PageProps<"/materials/[documentId]">): Promise<Metadata> {
  const document = await services.materials.getDocument((await params).documentId);
  return { title: document ? (document.title ?? document.fileName) : "הקובץ לא נמצא" };
}

export default async function DocumentPage({ params }: PageProps<"/materials/[documentId]">) {
  const document = await services.materials.getDocument((await params).documentId);
  if (!document) notFound();

  const isPdf = /\.pdf$/i.test(document.fileName);
  const finished = document.status === "completed" || document.status === "needs_review";
  const source = { documentId: document.id, isPdf, pageLabel: document.pageLabel };
  const [one, many] = pageCounts[document.pageLabel];

  return (
    <div className="space-y-6">
      <BackLink href={routes.materials}>לכל הקבצים</BackLink>

      <Card className="p-6 sm:p-8">
        <DocumentStatusBadge status={document.status} />
        <h1 className="mt-4 text-[1.75rem] leading-tight font-bold tracking-tight wrap-anywhere">
          {document.title ?? <bdi>{document.fileName}</bdi>}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {document.title && (
            <>
              <bdi>{document.fileName}</bdi> ·{" "}
            </>
          )}
          {document.pageCount && <>{countLabel(document.pageCount, one, many)} · </>}
          {languages[document.language ?? ""] && <>{languages[document.language!]} · </>}
          {formatFileSize(document.sizeBytes)} · {formatDate(document.uploadedAt)}
        </p>
        {document.summary && (
          <>
            <h2 className="mt-6 font-semibold">סיכום הקובץ</h2>
            <p className="mt-1.5 max-w-[68ch] leading-relaxed">{document.summary}</p>
            <p className="mt-1.5 text-sm text-ai">נכתב על ידי AI מתוך הקובץ בלבד.</p>
          </>
        )}
        {!finished && document.status !== "failed" && (
          <p className="mt-4 text-muted-foreground">
            {stepLabels[document.step]}… התוצאות יופיעו כאן כשהניתוח יסתיים.
          </p>
        )}
        {document.status === "failed" && (
          <Notice variant="error" className="mt-5">
            {document.error}
          </Notice>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <a href={routes.documentFile(document.id)} target="_blank" rel="noreferrer">
              <Download aria-hidden />
              הקובץ המקורי
            </a>
          </Button>
          {document.pageCount && (
            <Button asChild variant="secondary">
              <Link href={routes.documentText(document.id)}>
                <FileText aria-hidden />
                הטקסט שנקרא
              </Link>
            </Button>
          )}
          <DocumentActions document={document} onPage />
        </div>
      </Card>

      <ReviewCard document={document} isPdf={isPdf} />

      {finished && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>הפרקים בקובץ</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="divide-y">
                  {document.outline.map((chapter, index) => (
                    <li
                      key={index}
                      className="flex flex-wrap items-center justify-between gap-x-4 py-1.5"
                    >
                      <span className="min-w-0">{chapter.title}</span>
                      <SourceLink {...source} page={chapter.pageStart} />
                    </li>
                  ))}
                </ol>
                {document.outline.length === 0 && (
                  <p className="text-muted-foreground">הקובץ לא מחולק לפרקים.</p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>נושאי הבגרות בקובץ</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {document.chapters.map((chapter) => (
                    <li key={chapter.id}>
                      <Link
                        href={routes.knowledgeChapter(chapter.id)}
                        className="flex min-h-11 items-center justify-between gap-4 py-1.5 hover:text-primary"
                      >
                        <span>{chapter.title}</span>
                        <Badge>{countLabel(chapter.factCount, "פריט אחד", "פריטים")}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
                {document.chapters.length === 0 && (
                  <p className="text-muted-foreground">
                    לא נמצא בקובץ חומר ששייך לפרקי הבגרות באזרחות.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <ImportantConcepts facts={document.facts} />

          {document.facts.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-xl font-semibold">מה למדנו מהקובץ</h2>
              <Tabs defaultValue={kinds.find(({ kind }) => count(document, kind) > 0)?.kind}>
                <TabsList>
                  {kinds.map(({ kind, label }) => (
                    <TabsTrigger key={kind} value={kind} disabled={count(document, kind) === 0}>
                      {label} ({count(document, kind)})
                    </TabsTrigger>
                  ))}
                </TabsList>
                {kinds.map(({ kind }) => (
                  <TabsContent key={kind} value={kind}>
                    <Card className="mt-4 p-5 sm:p-6">
                      <FactList
                        {...source}
                        facts={document.facts.filter((fact) => fact.kind === kind)}
                      />
                    </Card>
                  </TabsContent>
                ))}
              </Tabs>
            </section>
          )}
        </>
      )}
    </div>
  );
}

const count = (document: DocumentDetails, kind: FactKind) =>
  document.facts.filter((fact) => fact.kind === kind).length;

function ImportantConcepts({ facts }: { facts: DocumentFact[] }) {
  const concepts = [...new Set(facts.filter((fact) => fact.important).map((fact) => fact.concept))];
  if (concepts.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>מושגים חשובים</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-wrap gap-2">
          {concepts.map((concept) => (
            <li key={concept} className="rounded-full bg-secondary px-3.5 py-1.5 text-sm">
              {concept}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Everything the student should look at in the original, with the reason. */
function ReviewCard({ document, isPdf }: { document: DocumentDetails; isPdf: boolean }) {
  const { pages, unconfirmed } = document.review;
  if (pages.length + unconfirmed.length === 0) return null;
  const source = { documentId: document.id, isPdf, pageLabel: document.pageLabel };
  return (
    <Card className="border-warning/40">
      <CardHeader>
        <CardTitle>
          {document.status === "needs_review" ? "מה כדאי לבדוק" : "הערות על הקובץ"}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {pages.length > 0 && (
          <ul className="divide-y">
            {pages.map(({ number, note }, index) => (
              <li key={index} className="py-2">
                <p className="leading-relaxed">{note}</p>
                <SourceLink {...source} page={number} />
              </li>
            ))}
          </ul>
        )}
        {unconfirmed.length > 0 && (
          <div>
            <h3 className="font-semibold">פריטים שלא אומתו</h3>
            <p className="mt-1 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
              ה־AI הציע אותם, אבל לא מצאנו להם אישור מדויק בטקסט של הקובץ. הם לא נכנסו לבסיס הידע.
            </p>
            <FactList {...source} facts={unconfirmed} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
