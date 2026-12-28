import {
  SkeletonForm,
  SkeletonGrid,
  SkeletonHeading,
  SkeletonPage,
} from "@/components/shared/page-skeleton";

export default function PracticeLoading() {
  return (
    <SkeletonPage className="space-y-4 sm:space-y-6">
      <SkeletonGrid
        count={3}
        className="md:grid-cols-3 [&>*]:grid [&>*]:min-h-18 [&>*]:items-center md:[&>*]:min-h-44"
      />
      <SkeletonHeading />
      <SkeletonForm />
    </SkeletonPage>
  );
}
