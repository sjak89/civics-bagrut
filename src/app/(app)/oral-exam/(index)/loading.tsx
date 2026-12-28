import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonHeading, SkeletonList, SkeletonPage } from "@/components/shared/page-skeleton";

export default function OralExamLoading() {
  return (
    <SkeletonPage className="space-y-8">
      <Card className="flex flex-col items-center gap-4 p-5 sm:p-8">
        <Skeleton className="size-22 rounded-full" />
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-full max-w-lg" />
        <Skeleton className="h-4 w-4/5 max-w-md" />
        <div className="mt-4 grid w-full gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
        </div>
      </Card>
      <SkeletonHeading />
      <SkeletonList rows={3} />
    </SkeletonPage>
  );
}
