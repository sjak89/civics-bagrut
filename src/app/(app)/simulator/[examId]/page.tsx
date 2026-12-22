import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BackLink } from "@/components/shared/back-link";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { routes } from "@/config/navigation";
import { ExamIntro } from "@/features/simulator/exam-intro";
import { ExamReport } from "@/features/simulator/exam-report";
import { ExamWaiting } from "@/features/simulator/exam-waiting";
import { services } from "@/services";

type Props = PageProps<"/simulator/[examId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const exam = await services.writtenExams.getExam((await params).examId);
  return { title: exam?.title ?? "הבחינה לא נמצאה" };
}

const descriptions = {
  ready: "הבחינה מוכנה. השאלות נכתבו על ידי AI מהחומרים שלך, והיא לא בחינה רשמית.",
  graded: "הבדיקה נעשתה על ידי AI לפי מחוון קבוע. היא טובה לתרגול ולא מחליפה בדיקה של מורה.",
};

export default async function ExamPage({ params }: Props) {
  const { examId } = await params;
  const exam = await services.writtenExams.getExam(examId);
  if (!exam) notFound();
  const { status } = exam;
  if (status === "in_progress") redirect(routes.examRoom(exam.id));
  const report = status === "graded" ? await services.writtenExams.getReport(exam.id) : null;

  return (
    <div className="space-y-6">
      <BackLink href={routes.simulator}>סימולטור בגרות</BackLink>
      <PageHeader
        title={exam.title}
        description={status === "ready" || status === "graded" ? descriptions[status] : undefined}
      />
      {(status === "preparing" || status === "grading") && (
        <Card className="p-5 sm:p-7">
          <ExamWaiting
            key={status}
            examId={exam.id}
            status={status}
            isStopped={exam.isStopped}
            error={exam.error}
          />
        </Card>
      )}
      {status === "ready" && <ExamIntro exam={exam} />}
      {report && <ExamReport report={report} />}
    </div>
  );
}
