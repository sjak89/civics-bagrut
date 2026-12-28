import { callApi, callStream, type ApiResult } from "@/lib/api/client";
import type { FilmEvent } from "@/server/lessons/scenes";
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

/** After this the film is made of the written text, without the AI. */
const MAX_WAIT_MS = 85_000;
const LESSON_STORE = "live-lesson:v7:";
const SEEN_STORE = "live-lesson:seen:v2:";
/** Films of earlier versions, which did not say whose they were. */
const OLD_STORE = /^live-lesson:(v[0-6]|seen):(?!v2:)/;
const MAX_SEEN = 10;
const FILM_STORE = "films:v1";
const MAX_FILMS = 12;
/** A film that broke off is still shown from so many scenes. */
const MIN_SCENES = 2;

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

/** A closed film stops the AI, and one that is too slow does too. */
function stopWhen(isStopped: () => boolean) {
  const stopper = new AbortController();
  const since = Date.now();
  const timer = setInterval(() => {
    if (isStopped() || Date.now() - since > MAX_WAIT_MS) stopper.abort();
  }, 1000);
  return { signal: stopper.signal, done: () => clearInterval(timer) };
}

interface SavedLesson {
  writtenAt: string | null;
  parts: ShownScene[][];
  /** The scene where the student stopped, or 0 at the end. */
  place: number;
}

/** Two students may use the same device, one after the other. */
const ownKey = ({ studentId, lesson }: LessonDetails) => `${studentId}:${lesson.id}`;

function savedLesson(details: LessonDetails) {
  const { writtenAt } = details;
  const saved = read<SavedLesson>(`${LESSON_STORE}${ownKey(details)}`);
  return saved?.writtenAt === writtenAt ? saved : null;
}
/** Long films fill the room of the site on the device, so the others make place when needed. */
function saveLesson(details: LessonDetails, film: SavedLesson) {
  const key = `${LESSON_STORE}${ownKey(details)}`;
  removeStored((other) => OLD_STORE.test(other));
  if (write(key, film)) return;
  removeStored((other) => other.startsWith("live-lesson:v") && other !== key);
  write(key, film);
}
function removeStored(isOld: (key: string) => boolean) {
  try {
    Object.keys(localStorage)
      .filter(isOld)
      .forEach((key) => localStorage.removeItem(key));
  } catch {}
}

/** Where the student stopped in the last film of this lesson. 0 when there is none. */
export const placeInLesson = (details: LessonDetails) => savedLesson(details)?.place ?? 0;

const seenFilms = (details: LessonDetails) =>
  read<string[]>(`${SEEN_STORE}${ownKey(details)}`) ?? [];
const addSeen = (details: LessonDetails, film: string) =>
  write(
    `${SEEN_STORE}${ownKey(details)}`,
    [film, ...seenFilms(details).filter((other) => other !== film)].slice(0, MAX_SEEN),
  );

interface FilmAnswer {
  film: { id: string; parts: ShownScene[][] };
  /** After this film none is left that the student did not see. */
  wantsNew: boolean;
}

async function askForFilm(details: LessonDetails, want: "any" | "unseen" | "new") {
  const late = new Promise<ApiResult<FilmAnswer>>((resolve) =>
    setTimeout(resolve, MAX_WAIT_MS, { ok: false, status: 0, code: "slow", message: "" }),
  );
  return Promise.race([
    callApi<FilmAnswer>(`/api/lessons/${encodeURIComponent(details.lesson.id)}/film`, {
      body: { want, seen: seenFilms(details) },
    }),
    late,
  ]);
}

/** Films that were asked for when the page opened, so that they start at once. */
const prepared = new Map<string, ReturnType<typeof askForFilm>>();
const preparedKey = ({ lesson, writtenAt }: LessonDetails) => `${lesson.id} ${writtenAt}`;

/** Brings the next film of a lesson before the student asks for it. */
export function prepareLessonFilm(details: LessonDetails) {
  const key = preparedKey(details);
  if (prepared.has(key)) return;
  keepAnswer(key, askForFilm(details, "any"));
}
function keepAnswer(key: string, answer: ReturnType<typeof askForFilm>) {
  prepared.set(key, answer);
  // What failed is asked for again when the student starts the film.
  void answer.then((result) => {
    if (!result.ok && prepared.get(key) === answer) prepared.delete(key);
  });
}

/**
 * The film of a lesson, which explains all of it. It is whole before it begins, so that it runs
 * without a stop. Every start shows another film, and the next one is made while this one runs.
 * Only `goesOn` takes the last one, from the place where the student stopped.
 */
export function lessonFilm(
  details: LessonDetails & { content: LessonContent },
  askInWriting: Film["askInWriting"],
  goesOn: boolean,
): Film {
  const { lesson, content, writtenAt } = details;
  let film: SavedLesson | null = null;
  return {
    subject: { lessonId: lesson.id },
    opening: openingScene(lesson.title, content),
    from: goesOn ? placeInLesson(details) : 0,
    async load(isNew, onScenes, isStopped) {
      const old = savedLesson(details);
      const show = (parts: ShownScene[][]) =>
        onScenes(arrange(lesson.title, content, parts, parts.length), true);
      if (goesOn && !isNew && old) {
        film = old;
        show(old.parts);
        return { ok: true, data: null };
      }
      const key = preparedKey(details);
      const waiting = isNew ? undefined : prepared.get(key);
      if (waiting) prepared.delete(key);
      let result = await (waiting ?? askForFilm(details, isNew ? "unseen" : "any"));
      if (!result.ok && waiting) result = await askForFilm(details, "any");
      if (isStopped()) return { ok: true, data: null };
      if (result.ok) {
        const { id, parts } = result.data.film;
        film = { writtenAt, parts, place: 0 };
        saveLesson(details, film);
        addSeen(details, id);
        show(parts);
        if (result.data.wantsNew) keepAnswer(key, askForFilm(details, "new"));
      } else {
        // Without the AI: an earlier film, or the written words.
        show(old?.parts ?? lessonParts(content).map((items) => items.map((item) => item.scene)));
      }
      return { ok: true, data: null };
    },
    keepPlace(index) {
      if (!film) return;
      film.place = index;
      saveLesson(details, film);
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
    async load(isNew, onScenes, isStopped) {
      const others = savedFilms(userId).filter((film) => film.topic !== topic);
      let film = isNew ? undefined : savedFilms(userId).find((item) => item.topic === topic);
      let isWhole = true;
      if (!film) {
        const made: SavedFilm = { topic, scenes: [], inMaterial: false };
        const limit = stopWhen(isStopped);
        const result = await callStream<FilmEvent>(
          "/api/films",
          { topic },
          (event) => {
            if (event.type === "end") made.inMaterial = event.inMaterial;
            else {
              made.scenes.push(event.scene);
              onScenes([...made.scenes], false);
            }
          },
          limit.signal,
        );
        limit.done();
        if (!result.ok && made.scenes.length < MIN_SCENES) return result;
        film = made;
        // A film that broke off in the middle still explains something, but it is not kept.
        isWhole = result.ok;
      }
      if (isWhole) write(`${FILM_STORE}:${userId}`, [film, ...others].slice(0, MAX_FILMS));
      onScenes(
        [...film.scenes, closingScene(topic)],
        true,
        film.inMaterial || !isWhole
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
