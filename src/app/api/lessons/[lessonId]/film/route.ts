import { after } from "next/server";

import { filmRequestSchema } from "@/features/learn/schemas";
import { ApiError, privateRoute } from "@/lib/api/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { countToday } from "@/server/daily-limit";
import { IngestionError } from "@/server/ingestion/types";
import { findFilm, makeFilm, prepareReadyFilms } from "@/server/lessons/films";
import { requireLesson } from "@/server/lessons/student-actions";

export const maxDuration = 180;

const PREPARE_MS = 60_000;

/** The whole film of a lesson: one that is ready, or a new one. */
export const POST = privateRoute<typeof filmRequestSchema, { lessonId: string }>(
  filmRequestSchema,
  async ({ params, input, supabase, userId }) => {
    const { title, stored } = await requireLesson(supabase, params.lessonId);
    if (!stored?.content) throw new ApiError(409, "changed", "השיעור עוד לא נכתב.");
    // Only what is the same for everybody is shared. A student's own documents stay theirs.
    const place = { title, content: stored.content, ownerId: stored.is_starter ? null : userId };
    after(() => prepareReadyFilms(Date.now() + PREPARE_MS, 1));
    if (input.want !== "new") {
      const { film, isUnseen, wantsNew } = await findFilm(supabase, place, input.seen);
      if (film && (isUnseen || input.want === "any")) return { film, wantsNew };
    }
    await countToday(createAdminClient(), userId, "films");
    const making = makeFilm(place);
    // A student who closes the page still finds the film the next time.
    after(() => making.catch(() => {}));
    try {
      return { film: await making, wantsNew: place.ownerId !== null };
    } catch (error) {
      console.error("No film:", error, error instanceof Error ? (error.cause ?? "") : "");
      const message =
        error instanceof IngestionError ? error.message : "הסרטון מתעכב. אפשר לנסות שוב.";
      throw new ApiError(503, "ai_failed", message);
    }
  },
);
