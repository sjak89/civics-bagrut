import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a page that depends on the address is loading. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="העמוד נטען" className="space-y-6">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}
