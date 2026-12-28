import "server-only";

import { z } from "zod";

import { requireSession } from "@/lib/auth/session";
import { keep, readNow } from "@/lib/kept";
import { unwrap } from "@/lib/supabase/result";
import { loadPlaces, storedSourcesSchema } from "@/server/tutor/sources";
import type { TutorMessage, TutorPart } from "@/types/domain";

import type { TutorService } from "../contracts";

const MAX_CONVERSATIONS = 200;
const TOPICS = 4;

export const tutorService: TutorService = {
  async getConversations() {
    "use cache: private";
    keep();
    const { supabase } = await requireSession();
    const rows = unwrap(
      await supabase
        .from("tutor_conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(MAX_CONVERSATIONS),
    );
    return rows.map((row) => ({ id: row.id, title: row.title, updatedAt: row.updated_at }));
  },

  async getMessages(conversationId) {
    if (!z.uuid().safeParse(conversationId).success) return null;
    await readNow();
    const { supabase } = await requireSession();
    const conversation = unwrap(
      await supabase
        .from("tutor_conversations")
        .select("id")
        .eq("id", conversationId)
        .maybeSingle(),
    );
    if (!conversation) return null;
    const rows = unwrap(
      await supabase
        .from("tutor_messages")
        .select("id, role, text, parts, sources, stopped")
        .eq("conversation_id", conversationId)
        .order("number"),
    ).map((row) => ({ ...row, sources: storedSourcesSchema.parse(row.sources) }));
    const placesOf = await loadPlaces(
      supabase,
      rows.flatMap((row) => row.sources),
    );
    return rows.map((row): TutorMessage => ({
      id: row.id,
      role: row.role as TutorMessage["role"],
      text: row.text,
      parts: row.parts as unknown as TutorPart[],
      sources: row.sources.map(placesOf),
      stopped: row.stopped,
    }));
  },

  async getTopics() {
    "use cache: private";
    keep();
    const { supabase } = await requireSession();
    // The concepts with the most information are the ones worth asking about.
    const rows = unwrap(
      await supabase
        .from("knowledge_concepts")
        .select("name, chapter_id, facts:document_facts!inner(id)")
        .eq("facts.important", true)
        .limit(400),
    );
    const topics: string[] = [];
    const chapters = new Set<string | null>();
    for (const row of rows
      .filter((concept) => concept.name.length <= 28)
      .sort((a, b) => b.facts.length - a.facts.length)) {
      if (chapters.has(row.chapter_id)) continue;
      chapters.add(row.chapter_id);
      topics.push(row.name);
      if (topics.length === TOPICS) break;
    }
    return topics;
  },
};
