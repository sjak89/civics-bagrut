import { ChevronLeft } from "lucide-react";

import Link from "@/components/shared/link";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { formatDate, formatDuration } from "@/lib/format";
import type { WrittenExamSummary } from "@/types/domain";

/** All exams of the student, newest first. */
export function ExamList({ exams }: { exams: WrittenExamSummary[] }) {
  return (
    <Card className="overflow-hidden">
      <ul className="divide-y">
        {exams.map((exam) => (
          <li key={exam.id}>
            <Link
              href={exam.status === "in_progress" ? routes.examRoom(exam.id) : routes.exam(exam.id)}
              className="flex min-h-19 items-center gap-4 px-5 py-3.5 transition-colors hover:bg-accent focus-visible:-outline-offset-2 sm:px-6"
            >
              <span className="min-w-0 flex-1">
                <span className="block leading-snug font-semibold">{exam.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {formatDate(exam.submittedAt ?? exam.createdAt)},{" "}
                  {exam.durationMinutes === null
                    ? "בלי שעון"
                    : formatDuration(exam.durationMinutes)}
                </span>
              </span>
              <ExamStatus exam={exam} />
              <ChevronLeft className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ExamStatus({ exam }: { exam: WrittenExamSummary }) {
  if (exam.status === "graded") {
    return (
      <span className="text-2xl font-bold tabular-nums">
        <span className="sr-only">ציון </span>
        {exam.grade}
      </span>
    );
  }
  if (exam.isStopped) return <Badge variant="destructive">נעצרה</Badge>;
  switch (exam.status) {
    case "preparing":
      return <Badge variant="ai">נכתבת</Badge>;
    case "ready":
      return <Badge variant="success">מוכנה</Badge>;
    case "in_progress":
      return <Badge variant="warning">באמצע</Badge>;
    case "grading":
      return <Badge variant="ai">בבדיקה</Badge>;
  }
}
