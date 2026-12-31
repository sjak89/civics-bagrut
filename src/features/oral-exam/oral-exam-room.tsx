"use client";

import {
  Check,
  Clock,
  Keyboard,
  Lightbulb,
  LoaderCircle,
  Mic,
  MicOff,
  PhoneOff,
  Send,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { CloseButton } from "@/components/ui/close-button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { routes } from "@/config/navigation";
import { ExaminerAvatar } from "@/features/oral-exam/examiner-avatar";
import { ExamRunner, type ExamSnapshot } from "@/features/oral-exam/live/runner";
import { useDraft } from "@/hooks/use-draft";
import { useHydrated } from "@/hooks/use-hydrated";
import { formatClock } from "@/lib/format";
import { AnswerSteps } from "@/features/oral-exam/answer-steps";
import { oralExamModes } from "@/features/oral-exam/modes";
import { splitQuestion } from "@/features/oral-exam/question-text";
import { cn } from "@/lib/utils";
import type { OralExamSession } from "@/types/domain";

const LOW_TIME_SECONDS = 60;

const statusTexts: Record<ExamSnapshot["phase"], string> = {
  ready: "הבוחן מחכה לך",
  connecting: "מתחברים לבוחן",
  examiner: "הבוחן מדבר",
  listening: "מקשיבים לך",
  thinking: "הבוחן חושב",
  reconnecting: "החיבור נקטע, מתחברים שוב. השעון עצר",
  stopped: "הבחינה בהפסקה",
  finishing: "שולחים את הבחינה לבדיקה",
  finished: "הבחינה הסתיימה",
};

export function OralExamRoom({ session }: { session: OralExamSession }) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [runner] = useState(() => new ExamRunner(session));
  const exam = useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot);
  const { phase, via } = exam;
  const isRunning = !["ready", "stopped", "finishing", "finished"].includes(phase);
  const isResumed = exam.turns.length > 0;

  useEffect(() => () => runner.dispose(), [runner]);
  useEffect(() => {
    // A closed or reloaded page never unmounts, and a phone may end one in the background.
    const save = (event: Event) => {
      if (event.type === "pagehide" || document.hidden) void runner.save();
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
    };
  }, [runner]);
  const showReport = useEffectEvent(() => router.refresh());
  useEffect(() => {
    if (phase === "finished") showReport();
  }, [phase]);
  useEffect(() => {
    if (!isRunning) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isRunning]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-5">
      <Card className="flex flex-col">
        <div className="flex min-h-18 items-center justify-between gap-3 border-b px-5 py-3 sm:px-6">
          <span
            role="timer"
            aria-label="הזמן שנותר"
            className={cn(
              "inline-flex items-center gap-2 text-lg font-semibold tabular-nums",
              isRunning && exam.secondsLeft <= LOW_TIME_SECONDS && "text-destructive",
            )}
          >
            <Clock className="size-5 text-muted-foreground" aria-hidden />
            {formatClock(exam.secondsLeft)}
          </span>
          <div className="-me-2 flex items-center gap-1.5">
            {(isRunning ||
              (phase === "stopped" && isResumed) ||
              (phase === "ready" && isResumed)) && <EndExam onEnd={() => runner.finish()} />}
            {isRunning ? (
              <LeaveExam />
            ) : (
              <CloseButton href={routes.oralExam} aria-label="יציאה מהבחינה" />
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col items-center px-5 py-6 text-center sm:px-10 sm:py-8 sideways:py-4">
          <ExaminerAvatar active={phase === "examiner"} />
          <p
            role="status"
            className="mt-4 flex min-h-7 items-center gap-2 font-medium text-muted-foreground"
          >
            {["connecting", "reconnecting", "thinking", "finishing"].includes(phase) && (
              <LoaderCircle className="size-4 animate-spin text-ai" aria-hidden />
            )}
            {phase === "listening" && via === "text"
              ? "אפשר לכתוב את התשובה"
              : phase === "listening" && exam.isMuted
                ? "המיקרופון מושתק"
                : statusTexts[phase]}
          </p>

          {exam.problem && (
            <Notice variant="error" role="alert" className="mt-4 text-start">
              {exam.problem.message}
            </Notice>
          )}

          {isRunning && isResumed && (
            <CurrentQuestion key={exam.state.position}>
              <h2 className="sr-only">השאלה הנוכחית</h2>
              {!exam.state.isFinished && (
                <p className="mb-3 text-sm font-semibold text-ai">
                  שאלה {exam.state.position + 1} מתוך {oralExamModes[exam.state.mode].questions}
                </p>
              )}
              <Question text={exam.state.isFinished ? "כל השאלות נשאלו." : exam.state.prompt} />
              {!exam.state.isFinished && exam.state.source && (
                <p className="mt-2 text-sm text-muted-foreground">מתוך בגרות {exam.state.source}</p>
              )}
              {!exam.state.isFinished && exam.state.withHelp && (
                <AnswerHelp runner={runner} exam={exam} />
              )}
            </CurrentQuestion>
          )}

          <div className="mt-auto w-full pt-6">
            {(phase === "ready" || phase === "stopped") &&
              (exam.problem?.kind === "finish" ? (
                <Button size="lg" onClick={() => runner.finish()}>
                  <Send aria-hidden />
                  שליחה חוזרת לבדיקה
                </Button>
              ) : (
                <StartChoice
                  isResumed={isResumed}
                  disabled={!hydrated}
                  onVoice={() => runner.startVoice()}
                  onText={() => runner.startText()}
                />
              ))}
            {isRunning && via === "voice" && <VoiceControls runner={runner} exam={exam} />}
            {isRunning && via === "text" && <TextAnswer runner={runner} exam={exam} />}
          </div>
        </div>
      </Card>

      <LiveTranscript exam={exam} />
    </div>
  );
}

function StartChoice({
  isResumed,
  disabled,
  onVoice,
  onText,
}: {
  isResumed: boolean;
  disabled: boolean;
  onVoice: () => void;
  onText: () => void;
}) {
  return (
    <>
      <h2 className="text-xl font-bold sm:text-2xl">
        {isResumed ? "ממשיכים מאותו מקום?" : "מוכנים להתחיל?"}
      </h2>
      <p className="mx-auto mt-2 max-w-[44ch] leading-relaxed text-muted-foreground">
        {isResumed
          ? "כל מה שנאמר עד עכשיו שמור."
          : "כדאי לשבת במקום שקט. הדפדפן יבקש רשות למיקרופון, והשעון יתחיל כשהבוחן יתחבר."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3 max-sm:*:w-full sm:mt-6">
        <Button variant="ai" size="lg" onClick={onVoice} disabled={disabled}>
          <Mic aria-hidden />
          {isResumed ? "המשך בקול" : "התחלה בקול"}
        </Button>
        <Button variant="secondary" size="lg" onClick={onText} disabled={disabled}>
          <Keyboard aria-hidden />
          {isResumed ? "המשך בכתב" : "בחינה בכתב"}
        </Button>
      </div>
    </>
  );
}

/** Every new question comes into view, also when the student was reading further down. */
function CurrentQuestion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const top = ref.current!.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) {
      ref.current!.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, []);
  return (
    <div
      ref={ref}
      className="mt-5 min-h-28 w-full scroll-mt-24 transition-opacity duration-300 motion-safe:starting:opacity-0"
    >
      {children}
    </div>
  );
}

function Question({ text }: { text: string }) {
  const { passage, question } = splitQuestion(text);
  return (
    <>
      {passage && (
        <p className="mx-auto mb-4 max-w-[60ch] rounded-lg bg-secondary/70 p-4 text-start leading-relaxed whitespace-pre-line">
          {passage}
        </p>
      )}
      <p
        className={cn(
          "mx-auto text-lg leading-relaxed font-semibold sm:text-xl sm:leading-relaxed",
          passage ? "max-w-[54ch] text-start" : "max-w-[40ch]",
        )}
      >
        {question}
      </p>
    </>
  );
}

/** The answer stays hidden until the student asks for it. */
function AnswerHelp({ runner, exam }: { runner: ExamRunner; exam: ExamSnapshot }) {
  const [isLoading, setIsLoading] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const help = exam.help?.position === exam.state.position ? exam.help : null;

  async function show() {
    if (help) return setIsHidden(!isHidden);
    setIsLoading(true);
    await runner.explain();
    setIsLoading(false);
  }

  return (
    <div className="mt-4">
      <Button
        variant="secondary"
        onClick={show}
        disabled={isLoading || (!help && exam.phase !== "listening")}
        aria-expanded={Boolean(help) && !isHidden}
      >
        {isLoading ? (
          <LoaderCircle className="animate-spin" aria-hidden />
        ) : (
          <Lightbulb aria-hidden />
        )}
        {help ? (isHidden ? "הצגת ההסבר" : "הסתרת ההסבר") : "הסבר לי את התשובה"}
      </Button>
      {help && !isHidden && (
        <section
          aria-label="הסבר התשובה"
          className="mx-auto mt-4 max-w-[60ch] overflow-hidden rounded-lg bg-ai-soft text-start"
        >
          <p className="border-b border-foreground/10 p-4 text-lg leading-relaxed font-semibold">
            {help.explanation}
          </p>
          <div className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-ai">כך עונים, לפי המחוון</h3>
            <AnswerSteps answer={help.answer} />
          </div>
          <p className="px-4 pb-4 text-sm text-muted-foreground">
            עכשיו במילים שלך. בדוח יצוין שנעזרת בהסבר.
          </p>
        </section>
      )}
    </div>
  );
}

function VoiceControls({ runner, exam }: { runner: ExamRunner; exam: ExamSnapshot }) {
  const isListening = exam.phase === "listening";
  return (
    <div className="flex flex-col items-center gap-5">
      <Microphone runner={runner} isOpen={isListening && !exam.isMuted} />
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          variant={exam.isMuted ? "destructive" : "secondary"}
          aria-pressed={exam.isMuted}
          onClick={() => runner.toggleMute()}
        >
          {exam.isMuted ? <MicOff aria-hidden /> : <Mic aria-hidden />}
          {exam.isMuted ? "ביטול ההשתקה" : "השתקה"}
        </Button>
        <Button disabled={!isListening || exam.isMuted} onClick={() => runner.endAnswer()}>
          <Check aria-hidden />
          סיימתי לענות
        </Button>
        <Button
          variant="ghost"
          className="text-muted-foreground"
          disabled={exam.phase === "connecting"}
          onClick={() => runner.startText()}
        >
          <Keyboard aria-hidden />
          מעבר לכתב
        </Button>
      </div>
    </div>
  );
}

const BARS = [0.5, 0.8, 1, 0.8, 0.5];

/** Shows whether the microphone is open, and moves with the student's voice. */
function Microphone({ runner, isOpen }: { runner: ExamRunner; isOpen: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const unsubscribe = runner.onLevel((level) => {
      // Speech is quiet as a number: 0.2 is already loud.
      ref.current?.style.setProperty("--level", String(Math.min(1, level * 6)));
    });
    return () => void unsubscribe();
  }, [runner]);
  return (
    <div
      ref={ref}
      role="img"
      aria-label={isOpen ? "המיקרופון פתוח" : "המיקרופון סגור"}
      className={cn(
        "flex h-16 items-center gap-4 rounded-full px-7 transition-colors duration-300",
        isOpen ? "bg-ai text-primary-foreground" : "bg-secondary text-muted-foreground",
      )}
    >
      {isOpen ? <Mic className="size-6" aria-hidden /> : <MicOff className="size-6" aria-hidden />}
      <span aria-hidden className="flex h-9 items-center gap-1.5">
        {BARS.map((share, index) => (
          <span
            key={index}
            className="w-1.5 rounded-full bg-current transition-[height] duration-100"
            style={{ height: `calc(6px + var(--level, 0) * ${share * 30}px)` }}
          />
        ))}
      </span>
    </div>
  );
}

function TextAnswer({ runner, exam }: { runner: ExamRunner; exam: ExamSnapshot }) {
  const { text, change } = useDraft(`oral-exam ${exam.state.id} ${exam.state.position}`);
  const latest = useRef(text);
  const setText = (next: string) => {
    latest.current = next;
    change(next);
  };
  // When the time ends in the middle of an answer, what was written so far is handed in.
  useEffect(() => runner.setDraft(text), [runner, text]);
  const isOpen = exam.phase === "listening";

  async function send() {
    if (!text.trim() || !isOpen) return;
    const sent = text;
    setText("");
    // A failed answer goes back into the box, before what was written meanwhile.
    if (!(await runner.sendText(sent))) {
      setText([sent, latest.current].filter((part) => part.trim()).join("\n"));
    }
  }

  return (
    <form
      className="w-full text-start"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <label htmlFor="exam-answer" className="sr-only">
        התשובה שלך
      </label>
      <textarea
        id="exam-answer"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={5}
        maxLength={4000}
        placeholder="כתיבת התשובה"
        className="w-full resize-y rounded-md border border-input bg-card p-3.5 text-base leading-relaxed placeholder:text-muted-foreground"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="submit" disabled={!isOpen || !text.trim()}>
          <Send className="-scale-x-100" aria-hidden />
          שליחת התשובה
        </Button>
        <Button
          variant="ghost"
          className="text-muted-foreground"
          disabled={!isOpen}
          onClick={() => runner.startVoice()}
        >
          <Mic aria-hidden />
          מעבר לקול
        </Button>
      </div>
    </form>
  );
}

function EndExam({ onEnd }: { onEnd: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <PhoneOff aria-hidden />
          סיום הבחינה
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>לסיים את הבחינה?</DialogTitle>
        <DialogDescription>
          התשובות שכבר נאמרו ייבדקו ויקבלו ציון. אי אפשר להמשיך את הבחינה אחרי הסיום.
        </DialogDescription>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            variant="destructive"
            onClick={() => {
              setIsOpen(false);
              onEnd();
            }}
          >
            סיום וקבלת ציון
          </Button>
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            המשך הבחינה
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Leaving keeps the exam open. The room saves what was said when it closes. */
function LeaveExam() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <CloseButton aria-label="יציאה מהבחינה" />
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>לצאת מהבחינה?</DialogTitle>
        <DialogDescription>
          מה שכבר ענית נשמר, השעון עוצר, ואפשר להמשיך אחר כך מאותו מקום. תשובה שהתחלת ולא סיימת לא
          תישמר.
        </DialogDescription>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <DialogClose asChild>
            <Button>להישאר בבחינה</Button>
          </DialogClose>
          <Button asChild variant="secondary">
            <Link href={routes.oralExam}>יציאה</Link>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LiveTranscript({ exam }: { exam: ExamSnapshot }) {
  const listRef = useRef<HTMLOListElement>(null);
  const length = exam.turns.reduce((sum, turn) => sum + turn.text.length, exam.interim.length);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [length]);
  return (
    <Card className="flex max-h-120 min-h-72 flex-col lg:max-h-160">
      <div className="flex min-h-18 items-center border-b px-5 py-3">
        <h2 className="font-semibold">תמלול חי</h2>
      </div>
      {exam.turns.length === 0 ? (
        <p className="m-auto max-w-[30ch] px-5 py-10 text-center text-sm leading-relaxed text-muted-foreground">
          השאלות והתשובות יופיעו כאן בכתב, ויישמרו עם הבחינה.
        </p>
      ) : (
        <ol
          ref={listRef}
          role="log"
          aria-label="תמלול הבחינה"
          tabIndex={0}
          className="flex-1 space-y-3 overflow-y-auto p-5"
        >
          {exam.turns.map((turn) => (
            <li
              key={turn.key}
              data-role={turn.role}
              className={cn(
                "rounded-lg p-3.5",
                turn.role === "examiner" ? "bg-ai-soft" : "bg-secondary",
              )}
            >
              <p
                className={cn(
                  "text-xs font-semibold",
                  turn.role === "examiner" ? "text-ai" : "text-muted-foreground",
                )}
              >
                {turn.role === "examiner" ? "הבוחן" : "התשובה שלך"}
              </p>
              <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line">
                {turn.text}
              </p>
            </li>
          ))}
          {exam.interim && (
            <li className="rounded-lg bg-secondary p-3.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
              {exam.interim}
            </li>
          )}
        </ol>
      )}
    </Card>
  );
}
