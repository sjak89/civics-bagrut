import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";

export function StatCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="size-[1.125rem] shrink-0 text-primary" strokeWidth={2} aria-hidden />
        <span>{label}</span>
      </div>
      <div>
        <p className="text-2xl leading-none font-bold tracking-tight sm:text-[1.75rem]">{value}</p>
        {detail && <p className="mt-2 text-[0.8125rem] text-muted-foreground">{detail}</p>}
      </div>
    </Card>
  );
}
