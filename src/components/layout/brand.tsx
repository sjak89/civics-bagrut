import { Landmark } from "lucide-react";

import Link from "@/components/shared/link";
import { siteConfig } from "@/config/site";

export function Brand() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-md">
      <span className="grid size-10 place-items-center rounded-md bg-linear-to-br from-[#4d9bff] to-[#8b5cf6] text-white shadow-[0_6px_20px_-4px_rgb(108_110_255/0.7)]">
        <Landmark className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-bold tracking-tight max-[359px]:sr-only">
        {siteConfig.name}
      </span>
    </Link>
  );
}
