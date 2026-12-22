import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PracticeRoundView } from "@/features/practice/practice-round";
import { services } from "@/services";

export const metadata: Metadata = { title: "תרגול" };

export default async function PracticeRoundPage({
  params,
}: PageProps<"/practice/rounds/[roundId]">) {
  const round = await services.practice.getRound((await params).roundId);
  if (!round) notFound();
  return <PracticeRoundView key={round.id} round={round} />;
}
