"use client";

import {
  LoaderCircle,
  MessageCircleQuestionMark,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SendHorizontal,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LessonContent, LessonDetails } from "@/types/domain";

import { useLesson } from "../lesson-context";
import { MAX_QUESTION_LENGTH } from "../schemas";
import { Character } from "./character";
import { LessonPlayer, type LessonSnapshot } from "./player";
import { CheckStage, Stage } from "./stage";

/** The main way to study a lesson: the teacher speaks, shows it and can be stopped. */
export function LiveLesson({ details }: { details: LessonDetails & { content: LessonContent } }) {
  const { ask } = useLesson();
  const { lesson, content, writtenAt } = details;
  const [player, setPlayer] = React.useState<LessonPlayer | null>(null);
  React.useEffect(() => () => player?.close(), [player]);

  function start() {
    const block = content.intro ?? content.simple[0] ?? content.sections[0]?.blocks[0];
    setPlayer(
      new LessonPlayer({
        lessonId: lesson.id,
        title: lesson.title,
        content,
        writtenAt,
        askInWriting: async (question) =>
          block
            ? ask({ blockId: block.id, paragraph: block.text }, "question", question)
            : { ok: false, status: 0, code: "empty", message: "אי אפשר לשאול על השיעור הזה." },
      }),
    );
  }

  return (
    <>
      <section
        aria-labelledby="live-lesson"
        className="relative overflow-hidden rounded-2xl bg-navy p-5 text-white sm:p-8"
      >
        <div className="relative z-10 max-w-[62%] sm:max-w-[65%]">
          <h2 id="live-lesson" className="text-xl leading-snug font-bold sm:text-2xl">
            המורה מלמד אותך בקול
          </h2>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-white/80 sm:text-base">
            הסבר בדיבור עם הדגמות מונפשות. אפשר לעצור ולשאול בכל רגע.
          </p>
          <Button variant="inverse" size="lg" className="mt-4 px-5 sm:px-7" onClick={start}>
            <Play aria-hidden className="fill-current" />
            התחלת השיעור
          </Button>
        </div>
        <Character
          look="teacher"
          mood="happy"
          isActive
          className="absolute end-2 -bottom-6 h-[88%] w-[34%] sm:end-10 sm:h-[105%]"
        />
      </section>
      <DialogPrimitive.Root
        open={player !== null}
        onOpenChange={(open) => !open && setPlayer(null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-navy/80" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onInteractOutside={(event) => event.preventDefault()}
            className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-navy pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white outline-none lg:inset-x-[max(2rem,calc(50%-32rem))] lg:inset-y-8 lg:rounded-2xl"
          >
            <DialogPrimitive.Title className="sr-only">
              שיעור עם המורה: {lesson.title}
            </DialogPrimitive.Title>
            {player && <Theatre player={player} title={lesson.title} />}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

const round =
  "grid size-12 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35";

function Theatre({ player, title }: { player: LessonPlayer; title: string }) {
  const state = React.useSyncExternalStore(
    player.subscribe,
    player.getSnapshot,
    player.getSnapshot,
  );
  const { phase, scenes, isWhole, index, beat, voice, notice, choice } = state;
  const scene = scenes[index];
  const isTalking = phase === "speaking";
  const isAsking = ["asking", "listening", "thinking", "answering"].includes(phase);
  const words =
    scene.kind === "check"
      ? choice === null
        ? "מה דעתכם? אפשר לבחור גם לפני שאני מסיים לדבר."
        : choice === scene.correctIndex
          ? "נכון מאוד!"
          : "לא בדיוק. הנה ההסבר."
      : (scene.beats[beat]?.say ?? "");

  return (
    <>
      <header className="flex items-center gap-3 px-3 pt-2 pb-2.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white/80">{title}</p>
          <div
            role="progressbar"
            aria-label="התקדמות בשיעור"
            aria-valuemin={1}
            aria-valuemax={scenes.length}
            aria-valuenow={index + 1}
            className="mt-1.5 flex gap-1"
          >
            {scenes.map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors duration-500",
                  i < index || phase === "finished"
                    ? "bg-white"
                    : i === index
                      ? "bg-[#8fb0ff]"
                      : "bg-white/20",
                )}
              />
            ))}
            {!isWhole && <span className="h-1.5 flex-[6] animate-pulse rounded-full bg-white/20" />}
          </div>
        </div>
        <DialogPrimitive.Close aria-label="יציאה מהשיעור" className={cn(round, "size-11")}>
          <X className="size-5" aria-hidden />
        </DialogPrimitive.Close>
      </header>

      <div
        className="relative min-h-0 flex-1 bg-background text-foreground lg:mx-5 lg:rounded-xl lg:[clip-path:inset(0_round_1rem)]"
        data-scene={scene.kind}
      >
        {scene.kind === "check" ? (
          <CheckStage
            key={index}
            scene={scene}
            choice={choice}
            onChoose={(option) => void player.choose(option)}
          />
        ) : (
          <Stage key={index} scene={scene} beat={beat} isTalking={isTalking} />
        )}
        {phase === "loading" && (
          <p
            role="status"
            className="absolute inset-x-4 bottom-4 mx-auto flex w-fit items-center gap-2.5 rounded-full bg-white px-5 py-3 text-[0.9375rem] font-medium shadow-pop"
          >
            <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden />
            המורה מכין עכשיו את ההדגמות
          </p>
        )}
        {phase === "paused" && (
          <button
            type="button"
            aria-label="המשך השיעור"
            onClick={player.resume}
            className="absolute inset-0 grid place-items-center bg-navy/35"
          >
            <span className="grid size-20 place-items-center rounded-full bg-white text-navy shadow-pop">
              <Play className="size-9 fill-current" aria-hidden />
            </span>
          </button>
        )}
      </div>

      {notice && (
        <p role="alert" className="mx-4 mt-3 rounded-md bg-white/10 px-3.5 py-2 text-sm sm:mx-5">
          {notice}
        </p>
      )}

      {isAsking ? (
        <Question key="question" player={player} state={state} />
      ) : phase === "finished" ? (
        <div className="space-y-3 p-4 sm:p-5">
          <p className="text-lg font-semibold">סיימנו! רוצים עוד סיבוב?</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="inverse" onClick={player.again}>
              <Sparkles aria-hidden />
              הסבר חדש עם דוגמאות אחרות
            </Button>
            <Button className="bg-white/10 hover:bg-white/20" onClick={player.restart}>
              <RotateCcw aria-hidden />
              מההתחלה
            </Button>
            <Button className="bg-white/10 hover:bg-white/20" onClick={player.stopToAsk}>
              <MessageCircleQuestionMark aria-hidden />
              יש לי שאלה
            </Button>
          </div>
        </div>
      ) : (
        <div className="px-3 pt-3 pb-3 sm:px-5 sm:pb-4">
          <div className="flex h-24 items-center gap-3 sm:h-22">
            {scene.kind !== "talk" && (
              <Character
                look="teacher"
                mood="happy"
                isTalking={isTalking}
                isPortrait
                className="h-20 w-16 shrink-0"
              />
            )}
            <div className="flex max-h-full min-w-0 flex-1 flex-col overflow-y-auto">
              <p
                data-testid="caption"
                className={cn(
                  "leading-relaxed sm:text-lg",
                  scene.kind === "talk" && "text-center",
                  words.length > 130 && "text-[0.9375rem] leading-snug sm:text-base",
                )}
              >
                {words}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <button
              type="button"
              aria-label="הקטע הקודם"
              className={round}
              onClick={player.back}
              disabled={index === 0}
            >
              <SkipForward className="size-5" aria-hidden />
            </button>
            {phase === "paused" ? (
              <button
                type="button"
                aria-label="המשך"
                className={cn(round, "bg-white text-navy hover:bg-[#e8eefc]")}
                onClick={player.resume}
              >
                <Play className="size-5 fill-current" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                aria-label="עצירה"
                className={cn(round, "bg-white text-navy hover:bg-[#e8eefc]")}
                onClick={player.pause}
                disabled={phase === "check"}
              >
                <Pause className="size-5 fill-current" aria-hidden />
              </button>
            )}
            <button
              type="button"
              aria-label="הקטע הבא"
              className={round}
              onClick={player.next}
              disabled={isWhole && index === scenes.length - 1}
            >
              <SkipBack className="size-5" aria-hidden />
            </button>
            <Button variant="ai" className="ms-auto h-12 px-4 sm:px-6" onClick={player.stopToAsk}>
              <MessageCircleQuestionMark aria-hidden />
              שאלה למורה
            </Button>
          </div>
          <p className="sr-only" role="status">
            {voice === "live" ? "המורה מדבר" : voice === "device" ? "קול המכשיר" : "כתוביות בלבד"}
          </p>
        </div>
      )}
    </>
  );
}

function Question({ player, state }: { player: LessonPlayer; state: LessonSnapshot }) {
  const [text, setText] = React.useState("");
  const { phase, voice, question, answer } = state;
  const isIdle = phase === "asking";

  function send(event: React.FormEvent) {
    event.preventDefault();
    const words = text.trim();
    if (!isIdle || words.length < 2) return;
    setText("");
    void player.askTyped(words);
  }

  return (
    <section aria-label="שאלה למורה" className="space-y-3 p-4 sm:p-5">
      {(question || answer) && (
        <div className="max-h-[32dvh] space-y-2 overflow-y-auto leading-relaxed">
          {question && <p className="text-white/70">{question}</p>}
          {answer && (
            <p data-testid="spoken-answer" className="text-[1.0625rem]">
              {answer}
            </p>
          )}
        </div>
      )}
      {phase === "listening" ? (
        <div className="flex items-center gap-4">
          <Level player={player} />
          <p role="status" className="flex-1 font-medium">
            המורה מקשיב. אפשר לשאול.
          </p>
          <Button variant="inverse" onClick={player.endQuestion}>
            <Square aria-hidden className="fill-current" />
            סיימתי
          </Button>
        </div>
      ) : phase === "thinking" || phase === "answering" ? (
        <p role="status" className="flex items-center gap-2.5 font-medium">
          {phase === "thinking" ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ) : (
            <Volume2 className="size-5 animate-pulse" aria-hidden />
          )}
          {phase === "thinking" ? "רגע, המורה חושב" : "המורה עונה"}
        </p>
      ) : (
        <>
          {!answer && <p className="font-semibold">השיעור נעצר. מה לא ברור?</p>}
          <form onSubmit={send} className="flex gap-2">
            {voice === "live" && (
              <Button variant="ai" className="px-4" onClick={() => void player.askAloud()}>
                <Mic aria-hidden />
                <span>לשאול בקול</span>
              </Button>
            )}
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              aria-label="השאלה שלך"
              placeholder={voice === "live" ? "או לכתוב כאן" : "כותבים כאן את השאלה"}
              enterKeyHint="send"
              className="h-11 min-w-0 flex-1 rounded-md bg-white px-3.5 text-base text-foreground placeholder:text-muted-foreground"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="שליחת השאלה"
              disabled={text.trim().length < 2}
            >
              <SendHorizontal aria-hidden className="-scale-x-100" />
            </Button>
          </form>
          {voice === "live" && (
            <p className="text-xs leading-relaxed text-white/60">
              הקול לא נשמר אצלנו. הוא נשלח ל־Google, שמשתמשת בו גם לשיפור המוצרים שלה.
            </p>
          )}
        </>
      )}
      {phase !== "listening" && (
        <Button className="w-full bg-white/10 hover:bg-white/20" onClick={player.continueLesson}>
          <Play aria-hidden className="fill-current" />
          ממשיכים בשיעור
        </Button>
      )}
    </section>
  );
}

/** Shows that the microphone hears something. */
function Level({ player }: { player: LessonPlayer }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    let frame = 0;
    const draw = () => {
      const size = 1 + Math.min(0.6, player.level() * 6);
      if (ref.current) ref.current.style.transform = `scale(${size})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [player]);
  return (
    <span className="relative grid size-12 place-items-center">
      <span ref={ref} aria-hidden className="absolute inset-0 rounded-full bg-ai/60" />
      <Mic className="relative size-6" aria-hidden />
    </span>
  );
}
