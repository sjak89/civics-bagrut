import type { Metadata } from "next";
import { notFound } from "next/navigation";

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
  return <PracticeSession key={info.mode} title={info.title} items={items} />;
}
