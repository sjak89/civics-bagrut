import { SkeletonText } from "@/components/shared/page-skeleton";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function RoundLoading() {
  return (
    <div
      role="status"
      aria-label="התרגול נטען"
      data-task
      className="mx-auto max-w-3xl space-y-4 sm:space-y-6"
    >
      <Skeleton className="h-8 w-44" />
      <Skeleton className="h-2.5 w-full rounded-full" />
      <Card className="p-5 sm:p-8">
        <SkeletonText lines={2} />
        <div className="mt-7 space-y-3">
          {[0, 1, 2, 3].map((index) => (
            <Skeleton key={index} className="h-14 rounded-md" />
          ))}
        </div>
      </Card>
    </div>
  );
}
