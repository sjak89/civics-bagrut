"use client";

import { LoadError } from "@/components/shared/load-error";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return <LoadError retry={retry} />;
}
