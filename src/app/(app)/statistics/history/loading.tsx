import { SkeletonList, SkeletonPage } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function HistoryLoading() {
  return (
    <SkeletonPage back>
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <Skeleton key={index} className="h-11 w-22 rounded-full" />
        ))}
      </div>
      <SkeletonList rows={6} />
    </SkeletonPage>
  );
}
