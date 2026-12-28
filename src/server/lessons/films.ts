import "server-only";

import { createHash } from "node:crypto";

import { lessonItems, lessonParts, type ShownScene } from "@/features/learn/live/scenes";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/supabase/result";
import { streamAi } from "@/server/ai/client";
import { buildStarterMaterial } from "@/server/starter/build";
import type { LessonContent } from "@/types/domain";

import { streamLessonScenes } from "./scenes";

/** A higher number gives all lessons new films. */
const VERSION = 1;
/** So many films of one lesson are kept. Everybody shares those of a ready lesson. */
export const KEPT_SHARED = 4;
const KEPT_OWN = 3;
const FILM_TIMEOUT_MS = 80_000;
const PART_TRIES = 2;

export interface LessonFilm {
  id: string;
  /** The scenes of each part of the lesson. */
  parts: ShownScene[][];
}

export interface FilmPlace {
  title: string;
  content: LessonContent;
  /** Null for a ready lesson, whose films everybody shares. */
  ownerId: string | null;
}

export function filmKey(title: string, content: LessonContent) {
  const text = [title, content.intro?.text ?? "", ...lessonItems(content).map((item) => item.text)];
  return createHash("sha256")
    .update(JSON.stringify([VERSION, text]))
    .digest("hex");
}

const stored = (db: Pick<AdminClient, "from">, { title, content, ownerId }: FilmPlace) => {
  const films = db.from("lesson_films").select("id").eq("lesson_key", filmKey(title, content));
  return (ownerId ? films.eq("user_id", ownerId) : films.is("user_id", null))
    .order("created_at", { ascending: false })
    .then(unwrap);
};

/**
 * Which film a student gets: the newest that they did not see, or else the one that they saw
 * longest ago. `seen` begins with the last one.
 */
export function chooseFilm(ids: string[], seen: string[]) {
  const unseen = ids.filter((id) => !seen.includes(id));
  const id = unseen[0] ?? ids.toSorted((a, b) => seen.indexOf(b) - seen.indexOf(a)).at(0) ?? null;
  return { id, isUnseen: unseen.length > 0, others: unseen.slice(1).length };
}

export async function findFilm(
  db: Pick<AdminClient, "from">,
  place: FilmPlace,
  seen: string[],
): Promise<{ film: LessonFilm | null; isUnseen: boolean; wantsNew: boolean }> {
  const ids = (await stored(db, place)).map((film) => film.id);
  const { id, isUnseen, others } = chooseFilm(ids, seen);
  // Every start should show another film, so one more is made while this one runs.
  const wantsNew = others === 0 && (place.ownerId !== null || ids.length < KEPT_SHARED);
  if (!id) return { film: null, isUnseen, wantsNew };
  const row = unwrap(await db.from("lesson_films").select("id, parts").eq("id", id).maybeSingle());
  return { film: row && (row as unknown as LessonFilm), isUnseen, wantsNew };
}

/** Writes all parts at the same time, so that the student waits for the slowest and not for all. */
async function writeParts({ title, content }: FilmPlace, signal: AbortSignal) {
  const make = async (part: number) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const scenes: ShownScene[] = [];
        for await (const scene of streamLessonScenes(title, content, part, streamAi, signal)) {
          scenes.push(scene);
        }
        return scenes;
      } catch (error) {
        if (attempt === PART_TRIES || signal.aborted) throw error;
        console.error("A part of a film is made again:", error);
      }
    }
  };
  return Promise.all(lessonParts(content).map((_, part) => make(part)));
}

/** Makes a new film of a lesson and keeps it. The oldest ones make place. */
export async function makeFilm(place: FilmPlace): Promise<LessonFilm> {
  const parts = await writeParts(place, AbortSignal.timeout(FILM_TIMEOUT_MS));
  const db = createAdminClient();
  const film = unwrap(
    await db
      .from("lesson_films")
      .insert({
        user_id: place.ownerId,
        lesson_key: filmKey(place.title, place.content),
        parts: parts as unknown as NonNullable<Json>,
      })
      .select("id")
      .single(),
  );
  const old = (await stored(db, place)).slice(place.ownerId ? KEPT_OWN : KEPT_SHARED);
  if (old.length > 0) {
    unwrap(
      await db
        .from("lesson_films")
        .delete()
        .in(
          "id",
          old.map(({ id }) => id),
        ),
    );
  }
  return { id: film.id, parts };
}

let isPreparing = false;

/**
 * Makes the first film of ready lessons that have none, one after the other, so that no student
 * waits for it. It stops when the free quota is used up, and goes on another time.
 */
export async function prepareReadyFilms(stopAt: number, limit = Infinity) {
  if (isPreparing) return;
  isPreparing = true;
  try {
    const db = createAdminClient();
    const lessons = unwrap(
      await db
        .from("lessons")
        .select("id, title, chapter_id, chapter:curriculum_chapters(title)")
        .is("owner_id", null)
        .eq("is_published", true),
    );
    const titles = new Map(lessons.map((lesson) => [lesson.id, lesson.title]));
    const { material } = buildStarterMaterial(
      "",
      lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        chapterId: lesson.chapter_id,
        chapterTitle: lesson.chapter.title,
      })),
    );
    const known = new Set(
      unwrap(await db.from("lesson_films").select("lesson_key").is("user_id", null)).map(
        (film) => film.lesson_key,
      ),
    );
    let made = 0;
    for (const { lesson_id, content } of material.contents) {
      const place = { title: titles.get(lesson_id)!, content, ownerId: null };
      if (known.has(filmKey(place.title, content))) continue;
      if (made === limit || Date.now() > stopAt) break;
      await makeFilm(place);
      made++;
    }
  } catch (error) {
    console.error("Preparing films stopped:", error);
  } finally {
    isPreparing = false;
  }
}
