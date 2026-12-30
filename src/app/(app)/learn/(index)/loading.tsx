import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonCard, SkeletonPage, SkeletonPoster } from "@/components/shared/page-skeleton";

export default function LearnLoading() {
  return (
    <SkeletonPage action>
      <SkeletonPoster className="h-64 max-lg:hidden" />
      <SkeletonCard lines={1} />
      <Skeleton className="h-13 w-full rounded-full sm:w-96" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <SkeletonPoster key={index} className="h-28 sm:h-72" />
        ))}
      </div>
    </SkeletonPage>
  );
}
