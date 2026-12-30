import { SkeletonCard } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function DocumentLoading() {
  return (
    <div role="status" aria-label="העמוד נטען" className="space-y-6">
      <Skeleton className="my-3 h-5 w-32" />
      <SkeletonCard lines={6} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <SkeletonCard lines={5} />
        <SkeletonCard lines={5} />
      </div>
    </div>
  );
}
