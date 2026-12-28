"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";

import { Morph } from "@/components/layout/page-motion";
import { SkeletonCard, SkeletonList } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { chapterHue } from "@/lib/chapter-hue";

/**
 * The top of a chapter or of a lesson before its words arrive. It has the colour and the name of
 * the poster that was pressed, so the poster grows into it at once and the words appear on it.
 */
export function LearnLoading() {
  return (
    <Suspense fallback={<Outline />}>
      <KnownOutline />
    </Suspense>
  );
}

function KnownOutline() {
  return <Outline {...useParams<{ chapterId?: string; lessonId?: string }>()} />;
}

function Outline({ chapterId, lessonId }: { chapterId?: string; lessonId?: string }) {
  const poster = (
    <div
      style={chapterId ? chapterHue(chapterId) : undefined}
      className={
        lessonId
          ? "aspect-[3/4] max-h-[clamp(22rem,100svh-17.5rem,38rem)] w-full rounded-2xl poster min-[480px]:aspect-video"
          : "h-[23rem] w-full rounded-2xl poster sm:h-96"
      }
    />
  );
  return (
    <div
      role="status"
      aria-label="העמוד נטען"
      className={lessonId ? "mx-auto max-w-4xl space-y-4 sm:space-y-5" : "space-y-6"}
    >
      <Skeleton className="my-3 h-5 w-36 max-lg:hidden" />
      {lessonId && <Skeleton className="h-8 w-64 max-w-full sm:h-11" />}
      {chapterId ? (
        <Morph name={lessonId ? `film-${lessonId}` : `chapter-${chapterId}`}>{poster}</Morph>
      ) : (
        <Skeleton className="h-96 w-full rounded-2xl" />
      )}
      {lessonId ? <SkeletonCard lines={4} /> : <SkeletonList />}
    </div>
  );
}
