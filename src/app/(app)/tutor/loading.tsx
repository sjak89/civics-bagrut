import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonRow } from "@/components/shared/page-skeleton";

/** The frame of the conversation has the size it has in tutor-chat.tsx. */
export default function TutorLoading() {
  return (
    <div
      role="status"
      aria-label="העמוד נטען"
      className="flex h-[calc(100dvh-10.75rem-env(safe-area-inset-bottom)-env(safe-area-inset-top))] min-h-114 flex-col overflow-hidden rounded-2xl border bg-card shadow-card lg:h-[calc(100dvh-8.5rem)]"
    >
      <SkeletonRow className="border-b px-4 py-3.5 sm:px-6" />
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-4">
        <Skeleton className="size-36 rounded-full" />
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-4 w-52" />
      </div>
      <div className="border-t p-4 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-11 w-32 shrink-0 rounded-full" />
            ))}
          </div>
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
