import { SkeletonCard, SkeletonPage } from "@/components/shared/page-skeleton";

export default function DocumentTextLoading() {
  return (
    <SkeletonPage back>
      <SkeletonCard lines={9} />
      <SkeletonCard lines={9} />
    </SkeletonPage>
  );
}
