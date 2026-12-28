import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonHeading, SkeletonList, SkeletonPage } from "@/components/shared/page-skeleton";

export default function OralExamLoading() {
  return (
    <SkeletonPage className="space-y-8">
      <Card className="flex flex-wrap items-center gap-4 p-4 sm:p-8">
        <Skeleton className="size-16 rounded-full sm:size-32" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-full max-w-lg" />
        </div>
        <div className="mt-2 grid w-full grid-cols-3 gap-2 sm:mt-4 sm:gap-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-19 rounded-xl sm:h-28" />
          ))}
        </div>
        <Skeleton className="mt-2 h-16 w-full rounded-xl" />
        <Skeleton className="h-13 w-full rounded-md" />
      </Card>
      <SkeletonHeading />
      <SkeletonList rows={3} />
    </SkeletonPage>
  );
}
