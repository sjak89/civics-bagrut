import {
  Columns3,
  Flag,
  Gavel,
  HeartHandshake,
  Landmark,
  Layers,
  Scale,
  ScrollText,
  ShieldCheck,
  Star,
  Users,
  Vote,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { ChapterIcon as ChapterIconName } from "@/types/domain";

const icons: Record<ChapterIconName, LucideIcon> = {
  scroll: ScrollText,
  flag: Flag,
  star: Star,
  users: Users,
  vote: Vote,
  heart: HeartHandshake,
  scale: Scale,
  shield: ShieldCheck,
  columns: Columns3,
  landmark: Landmark,
  gavel: Gavel,
  layers: Layers,
};

/** The bare drawing, for a poster. */
export function ChapterGlyph({ name, className }: { name: ChapterIconName; className?: string }) {
  const Icon = icons[name];
  return <Icon className={className} strokeWidth={1.25} aria-hidden />;
}

export function ChapterIcon({ name, className }: { name: ChapterIconName; className?: string }) {
  const Icon = icons[name];
  return (
    <span
      className={cn(
        "grid size-12 shrink-0 place-items-center rounded-md bg-primary-soft text-primary",
        className,
      )}
    >
      <Icon className="size-6" strokeWidth={1.75} aria-hidden />
    </span>
  );
}
