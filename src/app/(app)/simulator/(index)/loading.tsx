import { SkeletonForm, SkeletonPage } from "@/components/shared/page-skeleton";

export default function SimulatorLoading() {
  return (
    <SkeletonPage className="space-y-8">
      <SkeletonForm groups={5} />
    </SkeletonPage>
  );
}
