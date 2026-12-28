import { SkeletonList, SkeletonPage } from "@/components/shared/page-skeleton";

export default function KnowledgeLoading() {
  return (
    <SkeletonPage back>
      <SkeletonList rows={9} />
    </SkeletonPage>
  );
}
