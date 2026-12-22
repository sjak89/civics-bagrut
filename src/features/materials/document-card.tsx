import {
  CircleAlert,
  CircleCheck,
  Clock,
  FileImage,
  FileText,
  LoaderCircle,
  MonitorSmartphone,
  Presentation,
  Trash2,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate, formatFileSize } from "@/lib/format";
import type { DocumentStatus, StudyDocument } from "@/types/domain";

const statuses: Record<
  DocumentStatus,
  {
    label: string;
    icon: LucideIcon;
    variant: React.ComponentProps<typeof Badge>["variant"];
    spin?: boolean;
  }
> = {
  ready: { label: "מוכן ללמידה", icon: CircleCheck, variant: "success" },
  processing: { label: "בעיבוד", icon: LoaderCircle, variant: "primary", spin: true },
  queued: { label: "ממתין בתור", icon: Clock, variant: "neutral" },
  failed: { label: "העיבוד נכשל", icon: CircleAlert, variant: "destructive" },
  local: { label: "נבחר, לא הועלה", icon: MonitorSmartphone, variant: "warning" },
};

function FileIcon({ fileName, ...props }: LucideProps & { fileName: string }) {
  if (/\.(jpe?g|png)$/i.test(fileName)) return <FileImage {...props} />;
  if (/\.pptx$/i.test(fileName)) return <Presentation {...props} />;
  return <FileText {...props} />;
}

export function DocumentCard({
  document,
  onRemove,
}: {
  document: StudyDocument;
  onRemove?: () => void;
}) {
  const status = statuses[document.status];
  return (
    <Card className="flex h-full flex-col p-5">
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
            <bdi>{document.fileName}</bdi>
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{formatFileSize(document.sizeBytes)}</p>
        </div>
        {onRemove && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`הסרת ${document.fileName}`}
            className="-me-2 -mt-2 text-muted-foreground"
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5">
        <Badge variant={status.variant}>
          <status.icon className={status.spin ? "animate-spin" : undefined} aria-hidden />
          {status.label}
        </Badge>
        <time dateTime={document.uploadedAt} className="text-[0.8125rem] text-muted-foreground">
          {formatDate(document.uploadedAt)}
        </time>
      </div>
    </Card>
  );
}
