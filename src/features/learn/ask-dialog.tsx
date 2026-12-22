"use client";

import { LoaderCircle, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { LessonAnswer, LessonQuestionKind } from "@/types/domain";

import { SourceDetails } from "./lesson-block";
import { useLesson, type AskTarget } from "./lesson-context";
import { MAX_QUESTION_LENGTH } from "./schemas";

/** Questions about one paragraph. Earlier answers stay here, so they need not be asked again. */
export function AskDialog() {
  const { asking, setAsking } = useLesson();
  return (
    <Dialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
      {asking && (
        <DialogContent className="max-w-xl max-sm:top-auto max-sm:bottom-0 max-sm:w-full max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <AskPanel key={asking.blockId + (asking.quote ?? "")} target={asking} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function AskPanel({ target }: { target: AskTarget }) {
  const { answers, ask } = useLesson();
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState<LessonQuestionKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const saved = answers.filter((answer) => answer.blockId === target.blockId);

  async function send(kind: LessonQuestionKind) {
    setError(null);
    setPending(kind);
    const result = await ask(target, kind, kind === "question" ? question : undefined);
    setPending(null);
    if (!result.ok) return setError(result.message);
    if (kind === "question") setQuestion("");
    requestAnimationFrame(() => endRef.current?.scrollIntoView({ block: "nearest" }));
  }

  return (
    <div className="space-y-5">
      <div>
        <DialogTitle>שאלה על הפסקה</DialogTitle>
        <DialogDescription className="line-clamp-3 border-s-2 border-input ps-3 text-sm">
          {target.quote ?? target.paragraph}
        </DialogDescription>
      </div>

      {saved.length > 0 && (
        <ul className="space-y-4" aria-label="תשובות שמורות">
          {saved.map((answer) => (
            <Answer key={answer.id} answer={answer} />
          ))}
        </ul>
      )}
      <div role="status" className="empty:hidden">
        {pending && (
          <p className="flex items-center gap-2 text-sm text-ai">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            ה־AI כותב תשובה. זה יכול לקחת כמה שניות.
          </p>
        )}
      </div>
      {error && (
        <Notice variant="error" role="alert">
          {error}
        </Notice>
      )}
      <div ref={endRef} />

      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={pending !== null}
          onClick={() => send("simpler")}
        >
          הסבר פשוט יותר
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={pending !== null}
          onClick={() => send("example")}
        >
          דוגמה נוספת
        </Button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim().length >= 2) void send("question");
        }}
        className="space-y-2"
      >
        <label htmlFor="lesson-question" className="text-sm font-medium">
          שאלה משלך
        </label>
        <textarea
          id="lesson-question"
          value={question}
          rows={2}
          maxLength={MAX_QUESTION_LENGTH}
          onChange={(event) => setQuestion(event.target.value)}
          className="field-sizing-content max-h-40 min-h-20 w-full resize-none rounded-md border border-input bg-card px-4 py-3 text-base leading-relaxed outline-none focus-visible:border-ai focus-visible:ring-3 focus-visible:ring-ai/15"
        />
        <Button
          type="submit"
          variant="ai"
          disabled={pending !== null || question.trim().length < 2}
        >
          שליחת השאלה
        </Button>
      </form>
    </div>
  );
}

function Answer({ answer }: { answer: LessonAnswer }) {
  return (
    <li className="rounded-md bg-ai-soft p-4">
      <p className="text-sm font-semibold text-ai">{answer.question}</p>
      <p className="mt-2 leading-relaxed whitespace-pre-line">{answer.answer}</p>
      {answer.sources.length > 0 ? (
        <SourceDetails sources={answer.sources} />
      ) : (
        <Badge variant="ai" className="mt-2 bg-card">
          <Sparkles aria-hidden />
          מהידע של ה־AI, לא מהחומרים שלך
        </Badge>
      )}
    </li>
  );
}
