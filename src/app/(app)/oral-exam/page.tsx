import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { OralExamRoom } from "@/features/oral-exam/oral-exam-room";
import { services } from "@/services";

export const metadata: Metadata = { title: "בחינה בעל פה" };

export default async function OralExamPage() {
  const exam = await services.exams.getOralExam();
  return (
    <div className="space-y-5">
      <PageHeader title="בחינה בעל פה" description="תרגול תשובות בקול מול בוחן." />
      <OralExamRoom exam={exam} />
    </div>
  );
}
