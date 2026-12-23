import { FileText } from "lucide-react";
import * as React from "react";

import { routes } from "@/config/navigation";
import { pageName } from "@/features/materials/document-status";
import type { PageLabel } from "@/types/domain";

interface Source {
  documentId: string;
  documentName?: string;
  isPdf: boolean;
  page: number;
  pageLabel: PageLabel;
}

/** Opens the place a fact came from: the page of the PDF itself, or the text that was read. */
export function SourceLink({ documentId, documentName, isPdf, page, pageLabel }: Source) {
  const place = pageName(pageLabel, page);
  const className =
    "inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-md text-sm font-medium text-primary hover:underline";
  const content = (
    <>
      <FileText className="size-4 shrink-0" aria-hidden />
      <span className="truncate">
        {documentName && (
          <>
            <bdi>{documentName}</bdi>,{" "}
          </>
        )}
        {place}
      </span>
    </>
  );
  // Plain links: the target is a file, or a place inside a page that is not loaded yet.
  return isPdf ? (
    <a
      href={routes.documentFile(documentId, page)}
      target="_blank"
      rel="noreferrer"
      className={className}
    >
      {content}
    </a>
  ) : (
    <a href={routes.documentText(documentId, page)} className={className}>
      {content}
    </a>
  );
}

/** The document's own words, hidden until asked for. */
export function Quote({ children, label = "הציטוט מהמקור" }: { children: string; label?: string }) {
  return (
    <details className="group text-sm">
      <summary className="inline-flex min-h-10 cursor-pointer list-none items-center rounded-md text-muted-foreground underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
        {label}
      </summary>
      <blockquote className="border-s-2 border-input ps-3 pb-1 leading-relaxed text-muted-foreground">
        {children}
      </blockquote>
    </details>
  );
}
