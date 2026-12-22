import { Skeleton } from "@/components/ui/skeleton";

export default function AuthLoading() {
  return (
    <div role="status" aria-label="העמוד נטען">
      <Skeleton className="h-104 w-full rounded-2xl" />
    </div>
  );
}
