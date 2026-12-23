import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EmptyState } from "@/components/shared/empty-state";
import { findPracticeMode, practiceModes } from "@/features/practice/modes";
import { PracticeSession } from "@/features/practice/practice-session";
import { services } from "@/services";

export function generateStaticParams() {
  return practiceModes.map(({ mode }) => ({ mode }));
}

export async function generateMetadata({
  params,
}: PageProps<"/practice/[mode]">): Promise<Metadata> {
  return { title: findPracticeMode((await params).mode)?.title ?? "התרגול לא נמצא" };
}

export default async function PracticeModePage({ params }: PageProps<"/practice/[mode]">) {
  const info = findPracticeMode((await params).mode);
  if (!info) notFound();
  const items = await services.practice.getItems(info.mode);
  if (items.length === 0) {
    return <EmptyState title="עוד אין שאלות" text="השאלות בתרגול הזה יופיעו כאן ברגע שיתווספו." />;
  }
  return <PracticeSession key={info.mode} mode={info.mode} title={info.title} items={items} />;
}
