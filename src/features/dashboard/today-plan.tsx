"use client";

import {
  BookOpen,
  Check,
  ChevronLeft,
  FileText,
  FolderOpen,
  Layers,
  LoaderCircle,
  Mic,
  PencilLine,
  RefreshCw,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Notice } from "@/components/shared/notice";
import { useStartRound } from "@/features/practice/use-start-round";
import { callApi } from "@/lib/api/client";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PlanStep, PlanStepKind, StudyPlan } from "@/types/domain";

const stepIcons: Record<PlanStepKind, LucideIcon> = {
  lesson: BookOpen,
  practice: PencilLine,
  flashcards: Layers,
  mistakes: RotateCcw,
  oral: Mic,
  written: FileText,
  materials: FolderOpen,
};

export function TodayPlan({ plan }: { plan: StudyPlan }) {
  const router = useRouter();
  const { start, starting, isBusy, error } = useStartRound();
  const [isSending, setIsSending] = useState(false);
  const [isRefreshing, startRefresh] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const open = plan.steps.filter((step) => !step.isDone);
  const isDone = open.length === 0;
  const minutes = open.reduce((sum, step) => sum + step.minutes, 0);
  const isRenewing = isSending || isRefreshing;

  async function renew() {
    setIsSending(true);
    setMessage(null);
    const result = await callApi<{ open: number }>("/api/study-plan");
    setIsSending(false);
    if (!result.ok) setMessage(result.message);
    else if (result.data.open === 0) setMessage("אין כרגע עוד מה להוסיף לתוכנית של היום.");
    startRefresh(() => router.refresh());
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 text-sm text-white/75">
        <h3>התוכנית להיום</h3>
        <span>{isDone ? "הכול הושלם" : formatDuration(minutes)}</span>
      </div>
      {plan.note && <p className="mb-3 text-sm leading-relaxed text-white/75">{plan.note}</p>}
      <ol className="space-y-2">
        {plan.steps.map((step) => (
          <li key={step.id}>
            <Step
              step={step}
              isStarting={starting === step.id}
              isDisabled={isBusy || isRenewing}
              onStart={start}
            />
          </li>
        ))}
      </ol>
      {(error ?? message) && (
        <Notice variant={error ? "error" : "warning"} role="alert" className="mt-3">
          {error ?? message}
        </Notice>
      )}
      <button
        type="button"
        onClick={renew}
        disabled={isBusy || isRenewing}
        className="-ms-3 mt-2 inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white disabled:opacity-60"
      >
        <RefreshCw className={cn("size-4", isRenewing && "animate-spin")} aria-hidden />
        {isDone ? "עוד צעדים להיום" : "עדכון התוכנית"}
      </button>
    </div>
  );
}

function Step({
  step,
  isStarting,
  isDisabled,
  onStart,
}: {
  step: PlanStep;
  isStarting: boolean;
  isDisabled: boolean;
  onStart: ReturnType<typeof useStartRound>["start"];
}) {
  const Icon = step.isDone ? Check : stepIcons[step.kind];
  const { action } = step;
  const className = cn(
    "flex min-h-16 w-full items-center gap-3.5 rounded-lg bg-white/8 px-4 py-3 text-start transition-colors duration-200 hover:bg-white/14 focus-visible:outline-white disabled:cursor-default",
    step.isDone && "bg-white/4",
    isDisabled && !isStarting && "opacity-60",
  );
  const content = (
    <>
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-md bg-white/10",
          step.isDone && "bg-success text-white",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-medium wrap-anywhere">{step.title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-white/70" aria-live="polite">
          {step.isDone
            ? "הושלם"
            : isStarting
              ? "מכינים את השאלות, זה יכול לקחת עד דקה."
              : `${formatDuration(step.minutes)}. ${step.reason}`}
        </span>
      </span>
      {isStarting ? (
        <LoaderCircle className="size-5 shrink-0 animate-spin text-white/80" aria-hidden />
      ) : (
        <ChevronLeft className="size-5 shrink-0 text-white/60" aria-hidden />
      )}
    </>
  );
  return action.type === "link" ? (
    <Link href={action.href} className={className}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      disabled={isDisabled}
      onClick={() => onStart(step.id, action.input)}
      className={className}
    >
      {content}
    </button>
  );
}
