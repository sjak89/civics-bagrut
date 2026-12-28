import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { ExamHistory } from "@/features/oral-exam/exam-history";
import { ExamStart } from "@/features/oral-exam/exam-start";
import { services } from "@/services";

export const metadata: Metadata = { title: "בחינה בעל פה" };

export default async function OralExamPage() {
  const exams = await services.oralExam.getExams();
  return (
    <div className="space-y-8">
      <PageHeader inBar title="בחינה בעל פה" description="שיחה בקול מול בוחן, וציון תרגול בסוף." />
      <ExamStart />
      <Section title="הבחינות שלי">
        <ExamHistory exams={exams} />
      </Section>
    </div>
  );
}
