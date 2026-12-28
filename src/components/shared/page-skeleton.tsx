import * as React from "react";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * The parts of a page that is loading. Each loading.tsx puts them together in the shape of its
 * own page, so that the content appears where its outline was.
 */

/** The frame of a loading page, with the lines of its title. */
export function SkeletonPage({
  back,
  action,
  className,
  children,
}: {
  /** The page has a link back above its title. */
  back?: boolean;
  /** The page has a button beside its title. */
  action?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div role="status" aria-label="העמוד נטען" className={cn("space-y-6", className)}>
      {back && <Skeleton className="my-3 h-5 w-32 max-lg:hidden" />}
      {/* On a phone the top bar has the title already. */}
      <div className="flex flex-col gap-4 max-lg:hidden sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1">
          <Skeleton className="h-12 w-72 max-w-full" />
          <Skeleton className="mt-3 h-4 w-80 max-w-[85%]" />
        </div>
        {action && <Skeleton className="h-11 w-40 rounded-md" />}
      </div>
      {children}
    </div>
  );
}

/** Lines of text. The last one is shorter, as in a paragraph. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={cn("h-4", index === lines - 1 ? "w-3/5" : "w-full")} />
      ))}
    </div>
  );
}

export function SkeletonHeading() {
  return <Skeleton className="h-7 w-40" />;
}

export function SkeletonCard({
  lines = 3,
  className,
  children,
}: {
  lines?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <Skeleton className="mb-5 h-5 w-2/5" />
      {children ?? <SkeletonText lines={lines} />}
    </Card>
  );
}

/** An icon with two lines beside it, as in the rows and the small cards of the app. */
export function SkeletonRow({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3.5", className)}>
      <Skeleton className="size-10 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 space-y-2.5">
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="divide-y">
      {Array.from({ length: rows }, (_, index) => (
        <SkeletonRow key={index} className="min-h-18 px-5 py-3 sm:px-6" />
      ))}
    </Card>
  );
}

/** Cards of the same kind beside each other. `className` sets the columns. */
export function SkeletonGrid({ count, className }: { count: number; className?: string }) {
  return (
    <div className={cn("grid gap-3 sm:gap-4", className)}>
      {Array.from({ length: count }, (_, index) => (
        <Card key={index} className="p-4">
          <SkeletonRow />
        </Card>
      ))}
    </div>
  );
}

/** A large picture card, with its words at the bottom. */
export function SkeletonPoster({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col justify-end rounded-2xl p-5 sm:p-6", className)}>
      <Skeleton className="mb-auto h-7 w-24 rounded-full" />
      <Skeleton className="h-6 w-3/5" />
      <Skeleton className="mt-3 h-4 w-4/5" />
      <Skeleton className="mt-5 h-2 w-full" />
    </Card>
  );
}

/** The fields and the choices of a form. */
export function SkeletonForm({ groups = 3 }: { groups?: number }) {
  return (
    <SkeletonCard>
      <div className="space-y-6">
        {Array.from({ length: groups }, (_, index) => (
          <div key={index} className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-16 rounded-md" />
              <Skeleton className="h-16 rounded-md" />
            </div>
          </div>
        ))}
        <Skeleton className="h-12 w-full rounded-md" />
      </div>
    </SkeletonCard>
  );
}

/** For a page without an outline of its own. */
export function PageSkeleton() {
  return (
    <SkeletonPage>
      <SkeletonCard lines={4} />
      <SkeletonCard />
    </SkeletonPage>
  );
}
