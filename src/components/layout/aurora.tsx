"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { isActivePath, routes } from "@/config/navigation";

const parts: [name: string, paths: string[]][] = [
  ["learn", [routes.learn, routes.materials]],
  ["practice", [routes.practice]],
  ["tutor", [routes.tutor, routes.feed]],
  ["exam", [routes.oralExam, routes.simulator]],
  ["progress", [routes.statistics]],
];

/** The moving light behind the app. Its colours say in which part of the app the student is. */
export function Aurora() {
  return (
    <Suspense fallback={<Light />}>
      <LightOfPart />
    </Suspense>
  );
}

function LightOfPart() {
  const pathname = usePathname();
  return (
    <Light
      part={parts.find(([, paths]) => paths.some((path) => isActivePath(pathname, path)))?.[0]}
    />
  );
}

function Light({ part }: { part?: string }) {
  return (
    <div
      aria-hidden
      data-part={part}
      className="aurora pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <span />
      <span />
      <span />
    </div>
  );
}
