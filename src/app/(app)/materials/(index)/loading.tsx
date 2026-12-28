import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonGrid, SkeletonHeading, SkeletonPage } from "@/components/shared/page-skeleton";

export default function MaterialsLoading() {
  return (
    <SkeletonPage action>
      <Card className="flex h-72 flex-col items-center justify-center gap-4 rounded-2xl p-5">
        <Skeleton className="size-16 rounded-xl" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="h-11 w-32 rounded-md" />
      </Card>
      <SkeletonHeading />
      <SkeletonGrid
        count={4}
        className="sm:grid-cols-2 [&>*]:grid [&>*]:min-h-32 [&>*]:items-center"
      />
    </SkeletonPage>
  );
}
