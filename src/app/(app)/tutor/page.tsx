import type { Metadata } from "next";

import { TutorChat } from "@/features/tutor/tutor-chat";
import { services } from "@/services";

export const metadata: Metadata = { title: "המורה האישי" };

export default async function TutorPage() {
  const [sampleConversation, suggestions] = await Promise.all([
    services.tutor.getSampleConversation(),
    services.tutor.getSuggestedQuestions(),
  ]);
  return <TutorChat sampleConversation={sampleConversation} suggestions={suggestions} />;
}
