import type { Metadata } from "next";

import { TutorChat } from "@/features/tutor/tutor-chat";
import { services } from "@/services";

export const metadata: Metadata = { title: "המורה האישי" };

export default async function TutorPage({ searchParams }: PageProps<"/tutor">) {
  const { c } = await searchParams;
  const wanted = typeof c === "string" ? c : null;
  const [conversations, messages, topics, chapters] = await Promise.all([
    services.tutor.getConversations(),
    wanted ? services.tutor.getMessages(wanted) : null,
    services.tutor.getTopics(),
    services.materials.getKnowledgeChapters(),
  ]);
  return (
    <TutorChat
      // A deleted conversation is loaded again by the browser, which then says what happened.
      initial={{ conversations, conversationId: messages && wanted, messages: messages ?? [] }}
      topics={topics}
      hasMaterial={chapters.length > 0}
    />
  );
}
