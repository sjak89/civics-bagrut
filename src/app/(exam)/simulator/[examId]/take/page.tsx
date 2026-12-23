import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { routes } from "@/config/navigation";
import { ExamRoom } from "@/features/simulator/exam-room";
import { services } from "@/services";

export const metadata: Metadata = { title: "בחינה" };

export default async function ExamRoomPage({ params }: PageProps<"/simulator/[examId]/take">) {
  const { examId } = await params;
  const exam = await services.writtenExams.getExam(examId);
  if (!exam) notFound();
  if (exam.status !== "in_progress") redirect(routes.exam(exam.id));
  return <ExamRoom exam={exam} />;
}
