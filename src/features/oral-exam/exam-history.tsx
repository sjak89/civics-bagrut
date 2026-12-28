import { ChevronLeft } from "lucide-react";

import Link from "@/components/shared/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { oralExamModes } from "@/features/oral-exam/modes";
import { countLabel, formatDate } from "@/lib/format";
import type { OralExamListItem } from "@/types/domain";

export function ExamHistory({ exams }: { exams: OralExamListItem[] }) {
  if (exams.length === 0) {
    return (
      <Card className="p-6 text-muted-foreground">
        הבחינות שלך יופיעו כאן, עם הציון, התמלול והדוח.
      </Card>
    );
  }
  return (
    <Card>
      <ul className="divide-y">
        {exams.map((exam) => (
          <li key={exam.id}>
            <Link
              href={routes.oralExamination(exam.id)}
              className="flex min-h-18 items-center gap-4 px-5 py-3 transition-colors hover:bg-accent"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{oralExamModes[exam.mode].title}</span>
                <span className="block text-sm text-muted-foreground">
                  {formatDate(exam.startedAt)} · {countLabel(exam.minutes, "דקה אחת", "דקות")}
                </span>
              </span>
              {exam.score !== null ? (
                <span className="text-xl font-bold tabular-nums" aria-label={`ציון ${exam.score}`}>
                  {exam.score}
                </span>
              ) : exam.status === "in_progress" ? (
                <Badge variant="ai">אפשר להמשיך</Badge>
              ) : exam.status === "grading" ? (
                <Badge variant="primary">בבדיקה</Badge>
              ) : (
                <Badge>לא הושלמה</Badge>
              )}
              <ChevronLeft className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
