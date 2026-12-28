import { answerSteps } from "@/features/oral-exam/question-text";

/** An answer in the order in which it is said: a short title and a sentence or two for each step. */
export function AnswerSteps({ answer }: { answer: string }) {
  const steps = answerSteps(answer);
  if (steps.length === 1) return <p className="leading-relaxed">{steps[0].text}</p>;
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={index} className="flex gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-foreground/10 text-sm font-semibold tabular-nums"
          >
            {index + 1}
          </span>
          <div className="min-w-0 leading-relaxed">
            {step.title && <p className="font-semibold">{step.title}</p>}
            <p>{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
