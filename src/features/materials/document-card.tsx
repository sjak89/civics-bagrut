import * as React from "react";

import Link from "@/components/shared/link";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { routes } from "@/config/navigation";
import { DocumentActions } from "@/features/materials/document-actions";
import { DocumentStatusBadge, FileIcon, stepLabels } from "@/features/materials/document-status";
import { formatDate, formatFileSize } from "@/lib/format";
import type { StudyDocument } from "@/types/domain";

/** One uploaded document. The whole card opens it once there is something to see. */
export function DocumentCard({ document }: { document: StudyDocument }) {
  const { status } = document;
  const finished = status === "completed" || status === "needs_review";
  const working = status === "pending" || status === "processing";
  return (
    <Card className="relative flex h-full flex-col p-5">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
          <FileIcon
            fileName={document.fileName}
            className="size-6"
            strokeWidth={1.75}
            aria-hidden
          />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 leading-snug font-semibold wrap-anywhere">
            {finished ? (
              <Link
                href={routes.document(document.id)}
                prefetch
                className="after:absolute after:inset-0"
              >
                <bdi>{document.title ?? document.fileName}</bdi>
              </Link>
            ) : (
              <bdi>{document.fileName}</bdi>
            )}
          </h3>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {finished && document.title && (
              <>
                <bdi>{document.fileName}</bdi> ·{" "}
              </>
            )}
            {formatFileSize(document.sizeBytes)}
          </p>
        </div>
      </div>

      {working && (
        <div className="mt-4 space-y-2">
          <Progress
            value={document.progress}
            label={`התקדמות הניתוח של ${document.fileName}`}
            indicatorClassName="bg-ai"
          />
          <p className="text-sm text-muted-foreground">
            {status === "pending" && !document.error
              ? "הקובץ בתור."
              : status === "pending"
                ? "הניתוח ימשיך מאותו מקום."
                : `${stepLabels[document.step]}…`}
          </p>
          {document.error && <p className="text-sm text-warning">{document.error}</p>}
        </div>
      )}
      {status === "failed" && (
        <p className="mt-4 text-sm leading-relaxed text-destructive">{document.error}</p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
        <div className="flex items-center gap-2.5">
          <DocumentStatusBadge status={status} />
          <time dateTime={document.uploadedAt} className="text-[0.8125rem] text-muted-foreground">
            {formatDate(document.uploadedAt)}
          </time>
        </div>
        <DocumentActions document={document} className="relative -me-2 -mb-2" />
      </div>
    </Card>
  );
}
