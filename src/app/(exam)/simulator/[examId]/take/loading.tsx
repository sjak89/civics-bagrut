import { SkeletonCard } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function ExamRoomLoading() {
  return (
    <div role="status" aria-label="הבחינה נטענת">
      <div className="border-b bg-card/95 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-10 w-24 rounded-md" />
        </div>
      </div>
      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        <SkeletonCard lines={5} />
        <SkeletonCard lines={3} />
      </div>
    </div>
  );
}
