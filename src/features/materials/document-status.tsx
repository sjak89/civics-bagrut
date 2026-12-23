import {
  CircleAlert,
  CircleCheck,
  Clock,
  Eye,
  FileImage,
  FileText,
  LoaderCircle,
  Presentation,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";
import * as React from "react";

import { Badge } from "@/components/ui/badge";
import type { DocumentStatus, PageLabel, ProcessingStep } from "@/types/domain";

const statuses: Record<
  DocumentStatus,
  { label: string; icon: LucideIcon; variant: React.ComponentProps<typeof Badge>["variant"] }
> = {
  pending: { label: "ממתין לעיבוד", icon: Clock, variant: "neutral" },
  processing: { label: "בתהליך ניתוח", icon: LoaderCircle, variant: "ai" },
  completed: { label: "הושלם", icon: CircleCheck, variant: "success" },
  needs_review: { label: "נדרשת בדיקה", icon: Eye, variant: "warning" },
  failed: { label: "שגיאה בעיבוד", icon: CircleAlert, variant: "destructive" },
};

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  const { label, icon: Icon, variant } = statuses[status];
  return (
    <Badge variant={variant}>
      <Icon className={status === "processing" ? "animate-spin" : undefined} aria-hidden />
      {label}
    </Badge>
  );
}

export const stepLabels: Record<ProcessingStep, string> = {
  extract: "מחלצים את הטקסט מהקובץ",
  read: "קוראים סריקות ותמונות",
  analyze: "מאתרים מושגים, הגדרות ודוגמאות",
  describe: "כותבים כותרת וסיכום",
  merge: "מחברים לבסיס הידע שלך",
  plan: "מסדרים את הנושאים לשיעורים",
};

/** "עמוד 4", "שקף 2", "חלק 1" */
export function pageName(label: PageLabel, number: number) {
  return `${{ page: "עמוד", slide: "שקף", part: "חלק" }[label]} ${number}`;
}

export function FileIcon({ fileName, ...props }: LucideProps & { fileName: string }) {
  if (/\.(jpe?g|png)$/i.test(fileName)) return <FileImage {...props} />;
  if (/\.pptx$/i.test(fileName)) return <Presentation {...props} />;
  return <FileText {...props} />;
}
