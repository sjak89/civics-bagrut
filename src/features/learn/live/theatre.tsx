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
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";
import { cn } from "@/lib/utils";

import { MAX_QUESTION_LENGTH } from "../schemas";
import { Character } from "./character";
import { LessonPlayer, type LessonSnapshot } from "./player";
import { CheckStage, Stage } from "./stage";

const round =
  "grid size-12 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 disabled:opacity-35";

/** What is below the picture. On a phone that is held sideways it is beside the picture. */
const panel = "sideways:col-start-2 sideways:row-start-3 sideways:min-h-0 sideways:overflow-y-auto";

/** The screen on which a film is shown, over the whole page. */
export function TheatreDialog({
  player,
  title,
  ending,
  onClose,
}: {
  player: LessonPlayer | null;
  title: string;
  /** Shown when the film is over, instead of a plain sentence. */
  ending?: React.ReactNode;
  onClose(): void;
}) {
  React.useEffect(() => () => player?.close(), [player]);
  return (
    <DialogPrimitive.Root open={player !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-navy/80" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-navy pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white outline-none lg:inset-x-[max(2rem,calc(50%-32rem))] lg:rounded-2xl sideways:grid sideways:grid-cols-[minmax(0,1fr)_20rem] sideways:grid-rows-[auto_auto_minmax(0,1fr)] sideways:pr-[env(safe-area-inset-right)] sideways:pl-[env(safe-area-inset-left)] lg:[@media(min-height:760px)]:inset-y-8"
        >
          <DialogPrimitive.Title className="sr-only">סרטון עם המורה: {title}</DialogPrimitive.Title>
          {player && <Theatre player={player} title={title} ending={ending} />}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function Theatre({
  player,
  title,
  ending,
}: {
  player: LessonPlayer;
  title: string;
  ending?: React.ReactNode;
}) {
  const state = React.useSyncExternalStore(
    player.subscribe,
    player.getSnapshot,
    player.getSnapshot,
  );
  const { phase, scenes, isWhole, index, beat, voice, notice, choice, isTimeUp } = state;
  const scene = scenes[index];
  const isTalking = phase === "speaking";
  const isAsking = ["asking", "listening", "thinking", "answering"].includes(phase);
  const words =
    scene.kind === "check"
      ? choice === null
        ? "מה דעתכם? אפשר לבחור גם לפני שאני מסיים לדבר."
        : isTimeUp
          ? "זאת התשובה הנכונה. הנה ההסבר."
          : choice === scene.correctIndex
            ? "נכון מאוד!"
            : "לא בדיוק. הנה ההסבר."
      : (scene.beats[beat]?.say ?? "");

  return (
    <>
      <header className="flex items-center gap-3 px-3 pt-2 pb-2.5 sm:px-5 sideways:col-start-2 sideways:px-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white/80">{title}</p>
          <div
            role="progressbar"
            aria-label="התקדמות בשיעור"
            aria-valuemin={1}
            aria-valuemax={scenes.length}
            aria-valuenow={index + 1}
            className={cn("mt-1.5 flex", scenes.length > 14 ? "gap-px sm:gap-0.5" : "gap-1")}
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
        <DialogPrimitive.Close asChild>
          <CloseButton aria-label="יציאה מהשיעור" className="text-white" />
        </DialogPrimitive.Close>
      </header>

      <div
        className="relative min-h-0 flex-1 bg-background text-foreground lg:mx-5 lg:rounded-xl lg:[clip-path:inset(0_round_1rem)] sideways:col-start-1 sideways:row-span-3 sideways:row-start-1"
        data-theme="light"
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
            המורה מכין את הסרטון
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
        <p
          role="alert"
          className="mx-4 mt-3 rounded-md bg-white/10 px-3.5 py-2 text-sm sm:mx-5 sideways:col-start-2 sideways:mx-3 sideways:mt-0"
        >
          {notice}
        </p>
      )}

      {isAsking ? (
        <Question key="question" player={player} state={state} />
      ) : phase === "failed" ? (
        <div role="alert" className={cn(panel, "space-y-3 p-4 sm:p-5")}>
          <p className="font-medium">{state.failure}</p>
          <Button variant="inverse" onClick={player.again}>
            <RotateCcw aria-hidden />
            ניסיון נוסף
          </Button>
        </div>
      ) : phase === "finished" ? (
        <div className={cn(panel, "space-y-4 p-4 sm:p-5 sideways:px-3")}>
          {ending ?? <p className="text-lg font-semibold">סיימנו! רוצים עוד סיבוב?</p>}
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="inverse"
              className={cn(ending && "bg-white/10 text-white hover:bg-white/20")}
              onClick={player.again}
            >
              <Sparkles aria-hidden />
              הסבר חדש עם דוגמאות אחרות
            </Button>
            <Button className="bg-white/10 text-white hover:bg-white/20" onClick={player.restart}>
              <RotateCcw aria-hidden />
              מההתחלה
            </Button>
            <Button className="bg-white/10 text-white hover:bg-white/20" onClick={player.stopToAsk}>
              <MessageCircleQuestionMark aria-hidden />
              יש לי שאלה
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            panel,
            "gap-6 px-3 pt-3 pb-3 sm:px-5 md:flex md:flex-row-reverse md:items-center",
            "sideways:flex sideways:flex-col sideways:items-stretch sideways:gap-2 sideways:px-3",
          )}
        >
          <div className="flex h-24 min-w-0 flex-1 items-center gap-3 md:h-20 sideways:h-auto sideways:min-h-0">
            {scene.kind !== "talk" && (
              <Character
                look="teacher"
                mood="happy"
                isTalking={isTalking}
                isPortrait
                className="h-20 w-16 shrink-0 sideways:hidden"
              />
            )}
            <div className="flex max-h-full min-w-0 flex-1 flex-col overflow-y-auto">
              <p
                data-testid="caption"
                className={cn(
                  "leading-relaxed sm:text-lg",
                  scene.kind === "talk" && "text-center",
                  words.length > 100 && "text-[0.9375rem] leading-snug sm:text-base",
                )}
              >
                {words}
              </p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2.5 md:mt-0 sideways:gap-2">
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
            <button type="button" aria-label="הקטע הבא" className={round} onClick={player.next}>
              <SkipBack className="size-5" aria-hidden />
            </button>
            <Button
              variant="ai"
              className="ms-auto h-12 px-4 md:ms-2 sideways:ms-auto sideways:px-3"
              onClick={player.stopToAsk}
            >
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
    <section
      aria-label="שאלה למורה"
      className={cn(panel, "space-y-3 p-4 pt-2 sm:p-5 sm:pt-3 sideways:px-3 sideways:pt-0")}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">שאלה למורה</p>
        <CloseButton
          aria-label="חזרה לסרטון"
          className="-me-2 text-white"
          onClick={player.continueLesson}
        />
      </div>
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
          {!answer && <p className="text-white/80">הסרטון מחכה. מה לא ברור?</p>}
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
              className="h-11 min-w-0 flex-1 rounded-md bg-white px-3.5 text-base text-navy placeholder:text-[#636368]"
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
      <Button
        className="w-full bg-white/15 text-white hover:bg-white/25"
        onClick={player.continueLesson}
      >
        <Play aria-hidden className="fill-current" />
        ממשיכים בשיעור
      </Button>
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
