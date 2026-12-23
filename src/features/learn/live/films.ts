import { callApi, type ApiResult } from "@/lib/api/client";
import type { LessonContent, LessonDetails } from "@/types/domain";

import type { Film } from "./player";
import {
  arrange,
  closingScene,
  filmOpening,
  openingScene,
  scenesFromLesson,
  type Scene,
  type ShownScene,
} from "./scenes";

/** After this the lesson goes on with scenes from the written text. */
const MAX_WAIT_MS = 85_000;
const LESSON_STORE = "live-lesson:v2:";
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
  } catch {}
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

/** The film of a lesson. It is kept on the device until the lesson is written again. */
export function lessonFilm(
  { lesson, content, writtenAt }: LessonDetails & { content: LessonContent },
  askInWriting: Film["askInWriting"],
): Film {
  const key = `${LESSON_STORE}${lesson.id}`;
  return {
    subject: { lessonId: lesson.id },
    opening: openingScene(lesson.title, content),
    async load(isNew) {
      const stored = read<{ writtenAt: string | null; scenes: ShownScene[] }>(key);
      let scenes = !isNew && stored?.writtenAt === writtenAt ? stored.scenes : null;
      if (!scenes) {
        const result = await inTime(
          callApi<{ scenes: ShownScene[] }>(`/api/lessons/${encodeURIComponent(lesson.id)}/scenes`),
        );
        if (result.ok) {
          scenes = result.data.scenes;
          write(key, { writtenAt, scenes });
        }
      }
      return {
        ok: true,
        data: { scenes: arrange(lesson.title, content, scenes ?? scenesFromLesson(content)) },
      };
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
    async load(isNew) {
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
      return {
        ok: true,
        data: {
          scenes: [...film.scenes, closingScene(topic)],
          notice: film.inMaterial
            ? null
            : "הנושא הזה לא מופיע בחומרים שלך, ולכן ההסבר הוא מהידע הכללי של ה־AI. כדאי לבדוק אותו.",
        },
      };
    },
    askInWriting: async () => ({
      ok: false,
      status: 0,
      code: "voice_off",
      message: "הקול של המורה לא זמין כרגע. אפשר לשאול את זה בעמוד המורה האישי.",
    }),
  };
}
