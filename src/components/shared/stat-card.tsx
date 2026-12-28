import type { LucideIcon } from "lucide-react";

import { IconTile } from "@/components/shared/icon-tile";
import { Card } from "@/components/ui/card";

export function StatCard({
  icon: Icon,
  hue = 250,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  hue?: number;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <IconTile hue={hue} className="size-9 [&>svg]:size-[1.125rem]">
          <Icon />
        </IconTile>
        <span>{label}</span>
      </div>
      <div>
        <p className="text-[1.75rem] leading-none font-extrabold tracking-tight sm:text-4xl">
          {value}
        </p>
        {detail && <p className="mt-2 text-[0.8125rem] text-muted-foreground">{detail}</p>}
      </div>
    </Card>
  );
}
