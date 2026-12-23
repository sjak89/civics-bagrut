import type { Services } from "../contracts";
import { mockExam, oralExam } from "./exams";
import { sampleDocuments } from "./materials";
import { sampleConversation, suggestedQuestions } from "./tutor";

/** Sample content for the features whose backend is not built yet. */
export const sampleServices: Pick<Services, "exams" | "materials" | "tutor"> = {
  exams: {
    async getMockExam() {
      return mockExam;
    },
    async getOralExam() {
      return oralExam;
    },
  },
  materials: {
    async getDocuments() {
      return sampleDocuments;
    },
  },
  tutor: {
    async getSampleConversation() {
      return sampleConversation;
    },
    async getSuggestedQuestions() {
      return suggestedQuestions;
    },
  },
};
