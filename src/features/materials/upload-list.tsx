import { CircleAlert, CloudUpload, RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { Upload } from "@/features/materials/use-uploads";
import { formatFileSize } from "@/lib/format";

/** The files that are on their way to the server, and the ones that did not make it. */
export function UploadList({
  uploads,
  onRetry,
  onCancel,
}: {
  uploads: Upload[];
  onRetry: (upload: Upload) => void;
  onCancel: (id: string) => void;
}) {
  return (
    <Card>
      <ul aria-label="קבצים בהעלאה" className="divide-y">
        {uploads.map((upload) => {
          const failed = upload.state === "failed";
          return (
            <li key={upload.id} className="flex items-center gap-3.5 px-5 py-4">
              {failed ? (
                <CircleAlert className="size-6 shrink-0 text-destructive" aria-hidden />
              ) : (
                <CloudUpload className="size-6 shrink-0 text-primary" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-3">
                  <bdi className="truncate font-medium">{upload.file.name}</bdi>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {failed || upload.state === "waiting"
                      ? formatFileSize(upload.file.size)
                      : `${upload.progress}%`}
                  </span>
                </p>
                {failed ? (
                  <p role="alert" className="mt-1 text-sm text-destructive">
                    {upload.error}
                  </p>
                ) : (
                  <Progress
                    value={upload.progress}
                    label={`העלאת ${upload.file.name}`}
                    className="mt-2"
                  />
                )}
              </div>
              {failed && upload.canRetry && (
                <Button variant="secondary" size="sm" onClick={() => onRetry(upload)}>
                  <RotateCcw aria-hidden />
                  ניסיון חוזר
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={
                  failed ? `הסרת ${upload.file.name}` : `ביטול ההעלאה של ${upload.file.name}`
                }
                className="-me-2 text-muted-foreground"
                onClick={() => onCancel(upload.id)}
              >
                <X aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
