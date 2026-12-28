import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { routes } from "@/config/navigation";
import { DeleteExam } from "@/features/oral-exam/delete-exam";
import { ExamGrading } from "@/features/oral-exam/exam-grading";
import { ExamReport } from "@/features/oral-exam/exam-report";
import { oralExamModes } from "@/features/oral-exam/modes";
import { OralExamRoom } from "@/features/oral-exam/oral-exam-room";
import { countLabel, formatDate } from "@/lib/format";
import { services } from "@/services";

export const metadata: Metadata = { title: "בחינה בעל פה" };

export default async function OralExaminationPage({ params }: PageProps<"/oral-exam/[examId]">) {
  const exam = await services.oralExam.getExam((await params).examId);
  if (!exam) notFound();
  const { title } = oralExamModes[exam.mode];

  if (exam.session) {
    return (
      <div className="space-y-5" data-task>
        <PageHeader
          inBar
          title={title}
          description={`שאלות מבחינות בגרות קודמות באזרחות, ${exam.withHelp ? "עם" : "בלי"} עזרת תשובות.`}
        />
        <OralExamRoom key={exam.id} session={exam.session} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackLink href={routes.oralExam}>לכל הבחינות</BackLink>
      <PageHeader
        title={exam.report ? "דוח הבחינה" : title}
        description={`${title} · ${formatDate(exam.startedAt)} · ${countLabel(exam.minutes, "דקה אחת", "דקות")}${exam.withHelp ? " · עם עזרת תשובות" : ""}`}
      />
      {exam.status === "grading" && <ExamGrading examId={exam.id} error={exam.gradingError} />}
      {exam.status === "abandoned" && (
        <EmptyState
          title="הבחינה לא הושלמה"
          text="היא הסתיימה לפני שהייתה תשובה שאפשר לבדוק, ולכן אין לה ציון."
        />
      )}
      {exam.report && <ExamReport report={exam.report} results={exam.results} />}
      <DeleteExam examId={exam.id} />
    </div>
  );
}
