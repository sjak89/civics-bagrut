import {
  SkeletonCard,
  SkeletonHeading,
  SkeletonList,
  SkeletonPage,
} from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function StatisticsLoading() {
  return (
    <SkeletonPage className="space-y-8">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
        {[0, 1, 2, 3].map((index) => (
          <SkeletonCard key={index} className="p-4 sm:p-5">
            <Skeleton className="h-8 w-3/5" />
            <Skeleton className="mt-3 h-3 w-2/5" />
          </SkeletonCard>
        ))}
      </div>
      <SkeletonHeading />
      <SkeletonCard />
      <SkeletonList rows={4} />
    </SkeletonPage>
  );
}
