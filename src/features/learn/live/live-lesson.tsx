"use client";

import { Play, Sparkles } from "lucide-react";
import * as React from "react";

import { Morph } from "@/components/layout/page-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LessonContent, LessonDetails } from "@/types/domain";

import { useLesson } from "../lesson-context";
import { Backdrop } from "./backdrop";
import { Character } from "./character";
import { lessonFilm, placeInLesson, prepareLessonFilm } from "./films";
import { LessonPlayer } from "./player";
import { TheatreDialog } from "./theatre";

/** The main way to study a lesson: the teacher speaks, shows it and can be stopped. */
export function LiveLesson({
  details,
  onSeen,
  ending,
}: {
  details: LessonDetails & { content: LessonContent };
  /** The student saw all that the film explains and asks. */
  onSeen?: () => void;
  /** What the end of the film shows. `close` leaves the film. */
  ending?: (close: () => void) => React.ReactNode;
}) {
  const { ask } = useLesson();
  const { lesson, content } = details;
  const [player, setPlayer] = React.useState<LessonPlayer | null>(null);

  // It is on the device, so the server does not know it.
  const place = React.useSyncExternalStore(
    () => () => {},
    () => placeInLesson(details),
    () => 0,
  );

  // The film is brought before the student asks for it, so that it starts at once.
  React.useEffect(() => prepareLessonFilm(details), [details]);

  function start(goesOn: boolean) {
    const block = content.intro ?? content.simple[0] ?? content.sections[0]?.blocks[0];
    setPlayer(
      new LessonPlayer({
        ...lessonFilm(
          details,
          async (question) =>
            block
              ? ask({ blockId: block.id, paragraph: block.text }, "question", question)
              : { ok: false, status: 0, code: "empty", message: "אי אפשר לשאול על השיעור הזה." },
          goesOn,
        ),
        onSeen,
      }),
    );
  }

  const close = () => {
    setPlayer(null);
    prepareLessonFilm(details);
  };
  return (
    <>
      <Morph name={`film-${lesson.id}`}>
        <section
          aria-labelledby="live-lesson"
          className="relative isolate flex aspect-[3/4] max-h-[clamp(22rem,100svh-17.5rem,38rem)] w-full scroll-mt-24 flex-col justify-end overflow-hidden rounded-2xl bg-navy text-white shadow-lift min-[480px]:aspect-video"
        >
          <div aria-hidden className="absolute inset-0 -z-10">
            <Backdrop place="school" />
            <Character
              look="teacher"
              mood="happy"
              isActive
              className="absolute inset-x-0 bottom-[33%] mx-auto h-[54%] min-[480px]:bottom-[6%] min-[480px]:h-[74%]"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black from-20% via-black/60 via-42% to-transparent to-65% min-[480px]:from-black/90 min-[480px]:from-0% min-[480px]:via-black/45" />
          </div>
          <div className="p-5 sm:p-7">
            <h2
              id="live-lesson"
              className="scroll-mt-24 text-2xl leading-snug font-bold sm:text-3xl"
            >
              {place > 0 ? "ממשיכים בסרטון" : "הסרטון של השיעור"}
            </h2>
            <p className="mt-1 text-[0.9375rem] leading-snug text-white/85">
              המורה מסביר הכול בקול ובאנימציה. אפשר לעצור ולשאול.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {place > 0 && (
                <Button
                  variant="inverse"
                  size="lg"
                  className="h-14 grow rounded-full px-8 text-lg font-semibold sm:grow-0"
                  onClick={() => start(true)}
                >
                  <Play aria-hidden className="fill-current" />
                  המשך מאיפה שעצרת
                </Button>
              )}
              <Button
                variant="inverse"
                size="lg"
                className={cn(
                  "h-14 grow rounded-full px-8 text-lg font-semibold sm:grow-0",
                  place > 0 && "bg-white/20 text-white backdrop-blur-md hover:bg-white/30",
                )}
                onClick={() => start(false)}
              >
                {place > 0 ? (
                  <Sparkles aria-hidden />
                ) : (
                  <Play aria-hidden className="fill-current" />
                )}
                {place > 0 ? "סרטון חדש" : "התחלת השיעור"}
              </Button>
            </div>
          </div>
        </section>
      </Morph>
      <TheatreDialog
        player={player}
        title={lesson.title}
        ending={ending?.(close)}
        onClose={close}
      />
    </>
  );
}
