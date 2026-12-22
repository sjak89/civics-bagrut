"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import {
  CheckButton,
  NextButton,
  Prompt,
  Verdict,
  type QuestionProps,
} from "@/features/practice/question-card";

export function FillBlank({
  step: { question, answer, result },
  isSaving,
  error,
  isLast,
  onAnswer,
  onNext,
}: QuestionProps) {
  const [text, setText] = useState("");
  if (question.type !== "fill-blank") return null;
  const solution = result?.solution.type === "fill-blank" ? result.solution : null;
  const [before, after = ""] = question.prompt.split("____");
  const send = () => onAnswer({ type: "fill-blank", text });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!solution && text.trim() && !isSaving) send();
      }}
    >
      <p className="mb-3 text-sm text-muted-foreground">השלימו את המושג החסר</p>
      <Prompt passage={question.passage}>
        {before}
        {solution ? (
          <span className="rounded-sm bg-success-soft px-1.5 text-success">{solution.answer}</span>
        ) : (
          <>
            <span className="sr-only">המושג החסר</span>
            <span
              aria-hidden
              className="mx-1 inline-block w-28 border-b-2 border-primary align-baseline"
            />
          </>
        )}
        {after}
      </Prompt>
      <Input
        aria-label="המושג החסר"
        autoComplete="off"
        maxLength={200}
        value={answer?.type === "fill-blank" ? answer.text : text}
        readOnly={solution !== null || isSaving}
        onChange={(event) => setText(event.target.value)}
        className="mt-6 sm:max-w-sm"
      />
      <div aria-live="polite">
        {solution && result && (
          <Verdict
            isCorrect={result.isCorrect === true}
            title={
              !result.isCorrect ? "לא בדיוק" : solution.isTypo ? "נכון, עם שגיאת כתיב" : "נכון"
            }
            sources={result.sources}
          >
            {(!result.isCorrect || solution.isTypo) && (
              <p className="mt-1">
                התשובה: <strong>{solution.answer}</strong>
              </p>
            )}
            {solution.explanation && <p className="mt-1 leading-relaxed">{solution.explanation}</p>}
          </Verdict>
        )}
      </div>
      {solution ? (
        <NextButton isLast={isLast} onNext={onNext} />
      ) : (
        <CheckButton isSaving={isSaving} disabled={!text.trim()} error={error} onClick={send}>
          בדיקת התשובה
        </CheckButton>
      )}
    </form>
  );
}
