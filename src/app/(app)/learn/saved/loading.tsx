import { SkeletonCard, SkeletonPage } from "@/components/shared/page-skeleton";

export default function SavedLoading() {
  return (
    <SkeletonPage back>
      <SkeletonCard lines={4} />
      <SkeletonCard lines={3} />
    </SkeletonPage>
  );
}
