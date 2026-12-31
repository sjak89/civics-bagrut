"use client";

/** The answers of a question as large buttons, which show at once what was right. */
export function Choices({
  options,
  answer,
  picked,
  onPick,
}: {
  options: string[];
  answer: string;
  picked: string | null;
  onPick: (option: string) => void;
}) {
  return (
    <div className="grid w-full max-w-md gap-3">
      {options.map((option, index) => (
        <button
          key={option}
          type="button"
          className="game-choice game-choice-in"
          style={{ animationDelay: `${index * 60}ms` }}
          disabled={picked !== null}
          data-state={
            picked === null
              ? undefined
              : option === answer
                ? "right"
                : option === picked
                  ? "wrong"
                  : "off"
          }
          onClick={() => onPick(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
