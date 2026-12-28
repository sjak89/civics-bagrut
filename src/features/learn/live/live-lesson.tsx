"use client";

import { Play, Sparkles } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LessonContent, LessonDetails } from "@/types/domain";

import { useLesson } from "../lesson-context";
import { Character } from "./character";
import { lessonFilm, placeInLesson } from "./films";
import { LessonPlayer } from "./player";
import { TheatreDialog } from "./theatre";

/** The main way to study a lesson: the teacher speaks, shows it and can be stopped. */
export function LiveLesson({
  details,
  onFinished,
}: {
  details: LessonDetails & { content: LessonContent };
  /** The student watched the film to its end. */
  onFinished?: () => void;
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
        onEnd: onFinished,
      }),
    );
  }

  return (
    <>
      <section
        aria-labelledby="live-lesson"
        className="relative overflow-hidden rounded-2xl bg-navy p-5 text-white sm:p-8"
      >
        <div className="relative z-10 max-w-[62%] sm:max-w-[56%]">
          <h2 id="live-lesson" className="text-xl leading-snug font-bold sm:text-2xl">
            המורה מלמד אותך בקול
          </h2>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-white/80 sm:text-base">
            סרטון אנימציה שמסביר את כל מה שכתוב בשיעור, חדש בכל פעם. אפשר לעצור ולשאול בכל רגע.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {place > 0 && (
              <Button
                variant="inverse"
                size="lg"
                className="px-5 sm:px-7"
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
                "px-5 sm:px-7",
                place > 0 && "bg-white/10 text-white hover:bg-white/20",
              )}
              onClick={() => start(false)}
            >
              {place > 0 ? <Sparkles aria-hidden /> : <Play aria-hidden className="fill-current" />}
              {place > 0 ? "סרטון חדש" : "התחלת השיעור"}
            </Button>
          </div>
        </div>
        <Character
          look="teacher"
          mood="happy"
          isActive
          className="absolute end-2 -bottom-6 h-[88%] w-[34%] sm:end-10 sm:h-[105%]"
        />
      </section>
      <TheatreDialog player={player} title={lesson.title} onClose={() => setPlayer(null)} />
    </>
  );
}
