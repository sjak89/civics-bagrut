"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useId, useRef } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { OpenGradeView } from "@/features/practice/open-grade";
import {
  CheckButton,
  NextButton,
  Prompt,
  Sources,
  type QuestionProps,
} from "@/features/practice/question-card";
import { MAX_ANSWER_LENGTH } from "@/features/practice/schemas";
import { useDraft } from "@/hooks/use-draft";
import { showBelow } from "@/lib/show-below";

export function OpenQuestion({
  step: { question, answer, result },
  draftKey,
  isSaving,
  error,
  isLast,
  onAnswer,
  onNext,
}: QuestionProps) {
  const {
    text,
    change: setText,
    forget,
  } = useDraft(draftKey, answer?.type === "open" ? answer.text : "");
  const isSaved = result !== null;
  useEffect(() => {
    if (isSaved) forget();
  }, [isSaved, forget]);
  const answerId = useId();
  // On a phone the grade begins below the answer, behind the button that goes on.
  const grade = useRef<HTMLDivElement>(null);
  const isGraded = result?.status === "graded";
  useEffect(() => {
    if (isGraded) showBelow(grade.current);
  }, [isGraded]);
  if (question.type !== "open") return null;
  const solution = result?.solution.type === "open" ? result.solution : null;

  return (
    <div>
      <Prompt passage={question.passage}>{question.prompt}</Prompt>
      <label htmlFor={answerId} className="mt-6 mb-2 block text-sm font-medium">
        התשובה שלך
      </label>
      <Textarea
        id={answerId}
        value={text}
        readOnly={result !== null || isSaving}
        maxLength={MAX_ANSWER_LENGTH}
        onChange={(event) => setText(event.target.value)}
        placeholder="כדאי להתחיל בהצגת המושג, ואז לקשר אותו לשאלה"
        className="min-h-44"
      />
      {isSaving && (
        <p role="status" className="mt-4 flex items-center gap-2 text-ai">
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ה־AI בודק את התשובה לפי המחוון
        </p>
      )}
      {!result && (
        <CheckButton
          isSaving={isSaving}
          disabled={!text.trim()}
          error={error}
          onClick={() => onAnswer({ type: "open", text })}
        >
          שליחה לבדיקה
        </CheckButton>
      )}
      {result?.status === "waiting" && !isSaving && (
        <>
          <Notice variant="warning" role="alert" className="mt-5">
            <p>התשובה נשמרה, אבל עוד לא נבדקה. {error}</p>
            <p>אפשר להמשיך, ולבדוק אותה אחר כך מעמוד התרגול.</p>
          </Notice>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button size="lg" variant="secondary" onClick={() => onAnswer({ type: "open", text })}>
              לנסות לבדוק שוב
            </Button>
            <Button size="lg" onClick={onNext}>
              {isLast ? "לסיכום" : "המשך"}
            </Button>
          </div>
        </>
      )}
      {result?.status === "graded" && solution?.grade && (
        <>
          <div ref={grade} aria-live="polite" className="mt-7 scroll-mt-20">
            <OpenGradeView
              grade={solution.grade}
              rubric={solution.rubric}
              modelAnswer={solution.modelAnswer}
            />
          </div>
          <Sources sources={result.sources} />
          <NextButton isLast={isLast} onNext={onNext} />
        </>
      )}
    </div>
  );
}
