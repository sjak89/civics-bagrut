import { callApi, type ApiResult } from "@/lib/api/client";
import type { LessonContent, LessonDetails } from "@/types/domain";

import type { Film } from "./player";
import {
  arrange,
  closingScene,
  filmOpening,
  lessonParts,
  openingScene,
  type Scene,
  type ShownScene,
} from "./scenes";

/** After this the part is shown with scenes from the written text. */
const MAX_WAIT_MS = 85_000;
const RETRY_WITHIN_MS = 45_000;
const LESSON_STORE = "live-lesson:v3:";
const FILM_STORE = "films:v1";
const MAX_FILMS = 12;

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const inTime = <T>(answer: Promise<ApiResult<T>>): Promise<ApiResult<T>> =>
  Promise.race([
    answer,
    new Promise<ApiResult<T>>((resolve) =>
      setTimeout(
        () =>
          resolve({
            ok: false,
            status: 0,
            code: "slow",
            message: "זה לוקח יותר מדי זמן. אפשר לנסות שוב.",
          }),
        MAX_WAIT_MS,
      ),
    ),
  ]);

interface SavedLesson {
  writtenAt: string | null;
  /** Null for a part that is not made yet. */
  parts: (ShownScene[] | null)[];
  /** The scene where the student stopped, or 0 at the end. */
  place: number;
}

function savedLesson({ lesson, writtenAt }: LessonDetails) {
  const saved = read<SavedLesson>(`${LESSON_STORE}${lesson.id}`);
  return saved?.writtenAt === writtenAt ? saved : null;
}
/** Long films fill the room of the site on the device, so the others make place when needed. */
function saveLesson(id: string, film: SavedLesson) {
  const key = `${LESSON_STORE}${id}`;
  if (write(key, film)) return;
  try {
    Object.keys(localStorage)
      .filter((other) => other.startsWith("live-lesson:") && other !== key)
      .forEach((other) => localStorage.removeItem(other));
  } catch {}
  write(key, film);
}

/** Where the student stopped in the last film of this lesson. 0 when there is none. */
export const placeInLesson = (details: LessonDetails) => savedLesson(details)?.place ?? 0;

/**
 * The film of a lesson, which explains all of it. The parts are made one after the other while
 * the teacher already speaks. Every start makes a new film. Only `goesOn` takes the last one,
 * from the place where the student stopped.
 */
export function lessonFilm(
  details: LessonDetails & { content: LessonContent },
  askInWriting: Film["askInWriting"],
  goesOn: boolean,
): Film {
  const { lesson, content, writtenAt } = details;
  const items = lessonParts(content);
  let film: SavedLesson | null = null;
  return {
    subject: { lessonId: lesson.id },
    opening: openingScene(lesson.title, content),
    from: goesOn ? placeInLesson(details) : 0,
    async load(isNew, onScenes, isStopped) {
      const old = savedLesson(details);
      const mine: SavedLesson =
        goesOn && !isNew && old ? old : { writtenAt, parts: items.map(() => null), place: 0 };
      film = mine;
      const ready: ShownScene[][] = [];
      for (let part = 0; part < items.length; part++) {
        let scenes = mine.parts[part];
        if (!scenes) {
          const make = () =>
            inTime(
              callApi<{ scenes: ShownScene[] }>(
                `/api/lessons/${encodeURIComponent(lesson.id)}/scenes`,
                { body: { part, of: items.length } },
              ),
            );
          const since = Date.now();
          let result = await make();
          // The teacher still talks about the parts before, so there is time for another try.
          const mayRetry = part > 0 && !isStopped() && Date.now() - since < RETRY_WITHIN_MS;
          if (!result.ok && result.status === 503 && mayRetry) result = await make();
          if (isStopped()) return { ok: true, data: null };
          if (result.ok) {
            scenes = mine.parts[part] = result.data.scenes;
            saveLesson(lesson.id, mine);
          }
        }
        // Without the AI this part is taken from an earlier film, or from the written words.
        ready.push(scenes ?? old?.parts[part] ?? items[part].map((item) => item.scene));
        onScenes(arrange(lesson.title, content, ready, items.length), part === items.length - 1);
      }
      return { ok: true, data: null };
    },
    keepPlace(index) {
      if (!film || !film.parts.some(Boolean)) return;
      film.place = index;
      saveLesson(lesson.id, film);
    },
    askInWriting,
  };
}

export interface SavedFilm {
  topic: string;
  scenes: Scene[];
  inMaterial: boolean;
}

/** The films that were made on this device, the newest first. */
export const savedFilms = (userId: string) => read<SavedFilm[]>(`${FILM_STORE}:${userId}`) ?? [];

/** A film about whatever the student wrote. */
export function topicFilm(userId: string, topic: string): Film {
  return {
    subject: { topic },
    opening: filmOpening(topic),
    async load(isNew, onScenes) {
      const others = savedFilms(userId).filter((film) => film.topic !== topic);
      let film = isNew ? undefined : savedFilms(userId).find((item) => item.topic === topic);
      if (!film) {
        const result = await inTime(
          callApi<Omit<SavedFilm, "topic">>("/api/films", { body: { topic } }),
        );
        if (!result.ok) return result;
        film = { topic, ...result.data };
      }
      write(`${FILM_STORE}:${userId}`, [film, ...others].slice(0, MAX_FILMS));
      onScenes(
        [...film.scenes, closingScene(topic)],
        true,
        film.inMaterial
          ? null
          : "הנושא הזה לא מופיע בחומרים שלך, ולכן ההסבר הוא מהידע הכללי של ה־AI. כדאי לבדוק אותו.",
      );
      return { ok: true, data: null };
    },
    askInWriting: async () => ({
      ok: false,
      status: 0,
      code: "voice_off",
      message: "הקול של המורה לא זמין כרגע. אפשר לשאול את זה בעמוד המורה האישי.",
    }),
  };
}
