"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";

import { Notice } from "@/components/shared/notice";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { capabilities } from "@/config/capabilities";
import type { PracticeAnswer } from "@/features/practice/answer-schema";
import { cn } from "@/lib/utils";
import type { OpenQuestion } from "@/types/domain";

export function OpenQuestionCard({
  question,
  onDone,
}: {
  question: OpenQuestion;
  onDone: (success: boolean, answer: PracticeAnswer) => void;
}) {
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [met, setMet] = useState<number[]>([]);
  const answerId = useId();

  const toggle = (index: number) =>
    setMet((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index],
    );

  return (
    <div>
      <h2 className="text-xl leading-relaxed font-semibold">{question.prompt}</h2>
      <label htmlFor={answerId} className="mt-6 mb-2 block text-sm font-medium">
        התשובה שלך
      </label>
      <Textarea
        id={answerId}
        value={answer}
        readOnly={revealed}
        maxLength={10_000}
        onChange={(event) => setAnswer(event.target.value)}
        placeholder="כדאי להתחיל בהצגת המושג, ואז לקשר אותו לשאלה"
        className="min-h-44"
      />
      {!revealed ? (
        <div className="mt-6 flex justify-end">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={answer.trim().length === 0}
            onClick={() => setRevealed(true)}
          >
            השוואה לתשובה לדוגמה
          </Button>
        </div>
      ) : (
        <div className="mt-5 animate-in space-y-5 duration-300 fade-in-0 slide-in-from-bottom-2">
          {!capabilities.ai && (
            <Notice variant="disconnected">
              בדיקה אוטומטית של תשובות פתוחות עוד לא פעילה. בינתיים בודקים לבד, לפי המחוון.
            </Notice>
          )}
          <div className="rounded-lg bg-secondary p-4">
            <h3 className="font-semibold">תשובה לדוגמה</h3>
            <p className="mt-1.5 leading-relaxed">{question.modelAnswer}</p>
          </div>
          <fieldset>
            <legend className="mb-2 font-semibold">מה הופיע בתשובה שלך?</legend>
            <div className="space-y-2">
              {question.criteria.map((criterion, index) => {
                const isMet = met.includes(index);
                return (
                  <button
                    key={criterion}
                    type="button"
                    role="checkbox"
                    aria-checked={isMet}
                    onClick={() => toggle(index)}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-md border px-4 py-2.5 text-start text-[0.9375rem] leading-snug transition-colors",
                      isMet ? "border-primary bg-primary-soft" : "hover:bg-accent",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-5.5 shrink-0 place-items-center rounded-[6px] border-2 transition-colors",
                        isMet ? "border-primary bg-primary text-white" : "border-input",
                      )}
                      aria-hidden
                    >
                      {isMet && <Check className="size-3.5" strokeWidth={3} />}
                    </span>
                    {criterion}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="flex justify-end">
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={() =>
                onDone(met.length === question.criteria.length, {
                  type: "open",
                  questionId: question.id,
                  answerText: answer,
                  metCriteria: met,
                })
              }
            >
              המשך
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
