import { SkeletonCard, SkeletonPage } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <SkeletonPage>
      {[1, 2, 2].map((fields, index) => (
        <SkeletonCard key={index}>
          <div className="space-y-5">
            {Array.from({ length: fields }, (_, field) => (
              <div key={field} className="space-y-2.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-12 w-full rounded-md" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      ))}
    </SkeletonPage>
  );
}
