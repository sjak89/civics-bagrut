"use client";

import { Clapperboard, Play, Sparkles } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";

import { MAX_TOPIC_LENGTH } from "../schemas";
import { Character } from "./character";
import { savedFilms, topicFilm, type SavedFilm } from "./films";
import { LessonPlayer } from "./player";
import { TheatreDialog } from "./theatre";

const ideas = ["הפרדת רשויות", "דמוקרטיה מתגוננת", "מה ההבדל בין חוק יסוד לחוק רגיל?"];

/** Shows one film at a time. `show` must be called from a click, for the sound. */
export function useFilm(userId: string, onClose?: () => void) {
  const [film, setFilm] = React.useState<{ topic: string; player: LessonPlayer } | null>(null);
  return {
    show: (topic: string) => setFilm({ topic, player: new LessonPlayer(topicFilm(userId, topic)) }),
    dialog: (
      <TheatreDialog
        player={film?.player ?? null}
        title={film?.topic ?? ""}
        onClose={() => {
          setFilm(null);
          onClose?.();
        }}
      />
    ),
  };
}

/** The student writes any topic, and the teacher makes a short film about it. */
export function FilmMaker({ userId }: { userId: string }) {
  const [topic, setTopic] = React.useState("");
  const [saved, setSaved] = React.useState<SavedFilm[]>([]);
  const refresh = () => setSaved(savedFilms(userId));
  const { show, dialog } = useFilm(userId, refresh);
  // The films are kept on the device, so the server does not know them.
  React.useEffect(() => {
    const timer = window.setTimeout(() => setSaved(savedFilms(userId)));
    return () => window.clearTimeout(timer);
  }, [userId]);
  const words = topic.trim();

  return (
    <section
      aria-labelledby="film-maker"
      style={{ "--hue": 275 } as React.CSSProperties}
      className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lift poster sm:p-7"
    >
      <Character
        look="teacher"
        mood="happy"
        isActive
        className="absolute end-1 top-1.5 h-20 w-16 sm:end-8 sm:top-auto sm:-bottom-4 sm:h-32 sm:h-[95%] sm:w-40"
      />
      <div className="relative sm:max-w-[68%]">
        <h2
          id="film-maker"
          className="flex items-center gap-2 pe-24 text-xl font-bold sm:pe-0 sm:text-2xl"
        >
          <Clapperboard className="size-6 shrink-0" aria-hidden />
          סרטון על כל נושא
        </h2>
        <p className="mt-1 min-h-10 pe-20 text-sm leading-snug text-white/80 sm:mt-1.5 sm:min-h-0 sm:pe-0 sm:text-base sm:leading-relaxed">
          כותבים מה לא ברור, והמורה מסביר בקול עם הדגמה מצוירת.
        </p>
        <form
          className="mt-3.5 flex gap-2 sm:mt-4 sm:gap-2.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (words.length >= 2) show(words);
          }}
        >
          <input
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            maxLength={MAX_TOPIC_LENGTH}
            aria-label="הנושא של הסרטון"
            placeholder="למשל: מה זה פלורליזם?"
            enterKeyHint="go"
            className="h-12 min-w-0 flex-1 rounded-md bg-white px-4 text-base text-navy placeholder:text-[#636368]"
          />
          <Button
            type="submit"
            variant="inverse"
            className="h-12 max-sm:size-12 max-sm:p-0"
            disabled={words.length < 2}
          >
            <Sparkles aria-hidden />
            <span className="max-sm:sr-only">יצירת סרטון</span>
          </Button>
        </form>
        <div className="-mx-5 mt-3 scrollbar-none flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
          {(saved.length > 0 ? saved.slice(0, 6).map((film) => film.topic) : ideas).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => show(item)}
              className="inline-flex min-h-11 max-w-[16rem] shrink-0 items-center gap-1.5 rounded-full bg-black/25 px-3.5 text-sm font-medium transition-colors hover:bg-black/40"
            >
              <Play className="size-3.5 shrink-0 fill-current" aria-hidden />
              <span className="truncate">{item}</span>
            </button>
          ))}
        </div>
      </div>
      {dialog}
    </section>
  );
}
