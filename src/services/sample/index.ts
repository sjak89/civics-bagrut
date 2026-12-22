import type { Services } from "../contracts";
import { mockExam } from "./exams";

/** Sample content for the features whose backend is not built yet. */
export const sampleServices: Pick<Services, "exams"> = {
  exams: {
    async getMockExam() {
      return mockExam;
    },
  },
};
