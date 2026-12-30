import { FileText, MessageCircle, Mic, Shuffle, type LucideIcon } from "lucide-react";
import { IconTile } from "@/components/shared/icon-tile";
import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";

const actions: {
  href: string;
  title: string;
  text: string;
  icon: LucideIcon;
  hue: number;
  inBar?: boolean;
}[] = [
  {
    href: routes.practiceMode("mixed"),
    title: "תרגול מעורב",
    text: "שאלות מכל הסוגים",
    icon: Shuffle,
    hue: 40,
    inBar: true,
  },
  {
    href: routes.simulator,
    title: "סימולציית בגרות",
    text: "בחינה מלאה עם שעון",
    icon: FileText,
    hue: 5,
  },
  {
    href: routes.tutor,
    title: "שאלה למורה",
    text: "הסבר בשפה פשוטה",
    icon: MessageCircle,
    hue: 295,
  },
  {
    href: routes.oralExam,
    title: "בחינה בעל פה",
    text: "תרגול תשובות בקול",
    icon: Mic,
    hue: 345,
    inBar: true,
  },
];

/** On a phone, what the bottom bar already has is left out. */
export function QuickActions() {
  return (
    <ul aria-label="פעולות מהירות" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {actions.map(({ href, title, text, icon: Icon, hue, inBar }) => (
        <li key={href} className={inBar ? "max-lg:hidden" : undefined}>
          <Link
            href={href}
            className="flex h-full flex-wrap items-center gap-3 rounded-xl bg-card/75 p-3 shadow-card transition-[scale,background-color] duration-300 ease-spring hover:bg-accent active:scale-[0.94] sm:p-4"
          >
            <IconTile hue={hue}>
              <Icon />
            </IconTile>
            <span className="min-w-min flex-1 basis-16">
              <span className="block text-[0.9375rem] leading-snug font-semibold">{title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground max-sm:hidden">
                {text}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
