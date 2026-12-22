import type { Metadata } from "next";

import { ExamSimulator } from "@/features/simulator/exam-simulator";
import { services } from "@/services";

export const metadata: Metadata = { title: "סימולטור בגרות" };

export default async function SimulatorPage() {
  return <ExamSimulator exam={await services.exams.getMockExam()} />;
}
