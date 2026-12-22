import type { Services } from "../contracts";
import { oralExam } from "./exams";

/** Sample content for the features whose backend is not built yet. */
export const sampleServices: Pick<Services, "exams"> = {
  exams: {
    async getOralExam() {
      return oralExam;
    },
  },
};
