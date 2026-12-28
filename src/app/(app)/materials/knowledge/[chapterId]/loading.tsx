import { SkeletonCard, SkeletonPage } from "@/components/shared/page-skeleton";

export default function ConceptsLoading() {
  return (
    <SkeletonPage back>
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </SkeletonPage>
  );
}
