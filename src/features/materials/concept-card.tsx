import { CircleHelp, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Quote, SourceLink } from "@/features/materials/source-link";
import { cn } from "@/lib/utils";
import type { FactKind, KnowledgeConcept, KnowledgeSource } from "@/types/domain";

const kindLabels: Record<FactKind, string> = {
  definition: "הגדרה",
  explanation: "הסבר",
  example: "דוגמה",
  fact: "עובדה",
};

/**
 * One concept, with a clear line between what the documents say, what the AI added, and
 * what is missing.
 */
export function ConceptCard({ concept }: { concept: KnowledgeConcept }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{concept.name}</h2>

      <h3 className="mt-4 text-sm font-semibold text-muted-foreground">מהחומרים שלך</h3>
      <ul className="divide-y">
        {concept.statements.map((statement) => {
          const documents = new Set(statement.sources.map((source) => source.documentId)).size;
          return (
            <li key={statement.id} className="py-3 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{kindLabels[statement.kind]}</Badge>
                {documents > 1 && <Badge variant="success">מופיע ב־{documents} קבצים</Badge>}
              </div>
              <p className="mt-2 max-w-[70ch] leading-relaxed">{statement.text}</p>
              <Sources sources={statement.sources} />
            </li>
          );
        })}
      </ul>

      {concept.conflicts.map((conflict) => (
        <Panel key={conflict.id} icon={TriangleAlert} title="סתירה בין מקורות" tone="warning">
          <p className="leading-relaxed">{conflict.description}</p>
          <ul className="mt-2 space-y-2">
            {conflict.sources.map((source) => (
              <li key={source.factId}>
                <p className="leading-relaxed">{source.statement}</p>
                <SourceLink {...source} />
              </li>
            ))}
          </ul>
        </Panel>
      ))}
      {concept.additions.length > 0 && (
        <Panel icon={Sparkles} title="תוספת של ה־AI, לא מהחומרים שלך" tone="ai">
          {concept.additions.map((text) => (
            <p key={text} className="leading-relaxed">
              {text}
            </p>
          ))}
        </Panel>
      )}
      {concept.missing.length > 0 && (
        <Panel icon={CircleHelp} title="חסר או לא ברור בחומרים שלך" tone="neutral">
          <ul className="list-disc space-y-1 ps-5">
            {concept.missing.map((text) => (
              <li key={text} className="leading-relaxed">
                {text}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Card>
  );
}

function Sources({ sources }: { sources: KnowledgeSource[] }) {
  return (
    <ul className="mt-1">
      {sources.map((source) => (
        <li key={source.factId} className="flex flex-wrap items-start gap-x-4">
          <SourceLink {...source} />
          <Quote label="הציטוט">{source.quote}</Quote>
        </li>
      ))}
    </ul>
  );
}

function Panel({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: LucideIcon;
  title: string;
  tone: "warning" | "ai" | "neutral";
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "mt-4 rounded-md p-4",
        { warning: "bg-warning-soft", ai: "bg-ai-soft", neutral: "bg-secondary" }[tone],
      )}
    >
      <h3
        className={cn(
          "mb-2 flex items-center gap-2 text-sm font-semibold",
          { warning: "text-warning", ai: "text-ai", neutral: "text-muted-foreground" }[tone],
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {title}
      </h3>
      {children}
    </section>
  );
}
