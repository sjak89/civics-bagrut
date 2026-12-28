import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonCard, SkeletonPage, SkeletonPoster } from "@/components/shared/page-skeleton";

export default function LearnLoading() {
  return (
    <SkeletonPage action>
      <SkeletonPoster className="h-88 sm:h-64" />
      <SkeletonCard lines={1} />
      <Skeleton className="h-13 w-full rounded-full sm:w-96" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <SkeletonPoster key={index} className="h-72" />
        ))}
      </div>
    </SkeletonPage>
  );
}
