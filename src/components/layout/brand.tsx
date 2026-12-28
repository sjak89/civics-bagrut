import { Landmark } from "lucide-react";
import Link from "next/link";

import { siteConfig } from "@/config/site";

export function Brand() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-md">
      <span className="grid size-10 place-items-center rounded-md bg-navy text-white">
        <Landmark className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-bold tracking-tight max-[359px]:sr-only">
        {siteConfig.name}
      </span>
    </Link>
  );
}
