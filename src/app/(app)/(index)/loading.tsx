import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SkeletonGrid,
  SkeletonHeading,
  SkeletonPoster,
  SkeletonRow,
} from "@/components/shared/page-skeleton";

export default function DashboardLoading() {
  return (
    <div role="status" aria-label="העמוד נטען" className="space-y-8">
      <div className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Skeleton className="h-7 w-80 max-w-full lg:h-12 lg:w-[34rem]" />
          <Skeleton className="h-11 w-44 rounded-full lg:h-16 lg:w-72 lg:rounded-lg" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
          <Card className="flex min-h-[24.5rem] flex-col justify-end rounded-2xl p-6 sm:min-h-[31rem] sm:p-8">
            <Skeleton className="mx-auto mb-auto size-44 rounded-full" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-3 h-8 w-4/5" />
            <Skeleton className="mt-3 h-4 w-1/2" />
            <Skeleton className="mt-6 h-14 w-full rounded-full sm:w-52" />
          </Card>
          <Card className="space-y-7 rounded-2xl p-5 sm:p-6">
            <Skeleton className="h-5 w-2/5" />
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </Card>
        </div>
        <SkeletonGrid count={2} className="grid-cols-2" />
      </div>
      <SkeletonHeading />
      <SkeletonPoster className="mx-auto h-72 w-72 sm:h-96 sm:w-full" />
    </div>
  );
}
