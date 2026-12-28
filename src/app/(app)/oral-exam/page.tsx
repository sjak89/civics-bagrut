import type { Metadata } from "next";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { PageHeader } from "@/components/shared/page-header";
import { Section } from "@/components/shared/section";
import { routes } from "@/config/navigation";
import { ExamHistory } from "@/features/oral-exam/exam-history";
import { ExamStart } from "@/features/oral-exam/exam-start";
import { services } from "@/services";

export const metadata: Metadata = { title: "בחינה בעל פה" };

export default async function OralExamPage() {
  const [exams, chapters] = await Promise.all([
    services.oralExam.getExams(),
    services.materials.getKnowledgeChapters(),
  ]);
  const hasMaterial = chapters.length > 0;
  return (
    <div className="space-y-8">
      <PageHeader title="בחינה בעל פה" description="שיחה בקול מול בוחן, וציון תרגול בסוף." />
      {!hasMaterial && (
        <Notice variant="warning">
          השאלות נכתבות מהחומרים שלך, ועוד אין חומר מנותח בחשבון.{" "}
          <Link
            href={routes.materials}
            className="inline-flex min-h-10 items-center font-semibold underline"
          >
            להעלאת חומרים
          </Link>
        </Notice>
      )}
      <ExamStart hasMaterial={hasMaterial} />
      <Section title="הבחינות שלי">
        <ExamHistory exams={exams} />
      </Section>
    </div>
  );
}
