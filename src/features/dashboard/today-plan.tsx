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
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import Link from "@/components/shared/link";
import { Notice } from "@/components/shared/notice";
import { Card } from "@/components/ui/card";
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
    <Card className="p-4 sm:p-5">
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-lg font-bold">התוכנית להיום</h2>
        <span className="text-sm text-muted-foreground">
          {isDone ? "הכול הושלם" : formatDuration(minutes)}
        </span>
      </div>
      {plan.note && (
        <p className="mb-3 px-1 text-sm leading-relaxed text-muted-foreground">{plan.note}</p>
      )}
      <ol className="divide-y">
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
        className="mt-1 inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-primary transition-colors hover:bg-accent disabled:opacity-60"
      >
        <RefreshCw className={cn("size-4", isRenewing && "animate-spin")} aria-hidden />
        {isDone ? "עוד צעדים להיום" : "עדכון התוכנית"}
      </button>
    </Card>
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
    "flex min-h-16 w-full items-center gap-3.5 rounded-md px-1 py-2.5 text-start transition-colors duration-200 hover:bg-accent disabled:cursor-default",
    step.isDone && "text-muted-foreground",
    isDisabled && !isStarting && "opacity-60",
  );
  const content = (
    <>
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-md bg-primary-soft text-primary",
          step.isDone && "bg-success text-primary-foreground",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-medium wrap-anywhere">{step.title}</span>
        <span
          className="mt-0.5 block text-sm leading-snug text-muted-foreground"
          aria-live="polite"
        >
          {step.isDone
            ? "הושלם"
            : isStarting
              ? "מכינים את השאלות, זה יכול לקחת עד דקה."
              : `${formatDuration(step.minutes)}. ${step.reason}`}
        </span>
      </span>
      {isStarting ? (
        <LoaderCircle className="size-5 shrink-0 animate-spin text-primary" aria-hidden />
      ) : (
        <ChevronLeft className="size-5 shrink-0 text-muted-foreground" aria-hidden />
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
