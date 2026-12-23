import * as React from "react";

import { Quote, SourceLink } from "@/features/materials/source-link";
import type { DocumentFact, PageLabel } from "@/types/domain";

export function FactList({
  facts,
  documentId,
  isPdf,
  pageLabel,
}: {
  facts: DocumentFact[];
  documentId: string;
  isPdf: boolean;
  pageLabel: PageLabel;
}) {
  return (
    <ul className="divide-y">
      {facts.map((fact) => (
        <li key={fact.id} className="py-4 first:pt-1 last:pb-0">
          <p className="text-sm font-semibold text-muted-foreground">{fact.concept}</p>
          <p className="mt-1 max-w-[70ch] leading-relaxed">{fact.statement}</p>
          <div className="mt-1 flex flex-wrap items-start gap-x-4">
            <SourceLink
              documentId={documentId}
              isPdf={isPdf}
              page={fact.page}
              pageLabel={pageLabel}
            />
            <Quote>{fact.quote}</Quote>
          </div>
        </li>
      ))}
    </ul>
  );
}
