import { FileText, MessageCircle, Mic, Shuffle, type LucideIcon } from "lucide-react";
import Link from "next/link";

import { routes } from "@/config/navigation";
import { cn } from "@/lib/utils";

const actions: { href: string; title: string; text: string; icon: LucideIcon; ai?: boolean }[] = [
  {
    href: routes.practiceMode("mixed"),
    title: "תרגול מעורב",
    text: "שאלות מכל הסוגים",
    icon: Shuffle,
  },
  { href: routes.simulator, title: "סימולציית בגרות", text: "בחינה מלאה עם שעון", icon: FileText },
  {
    href: routes.tutor,
    title: "שאלה למורה",
    text: "הסבר בשפה פשוטה",
    icon: MessageCircle,
    ai: true,
  },
  { href: routes.oralExam, title: "בחינה בעל פה", text: "תרגול תשובות בקול", icon: Mic, ai: true },
];

export function QuickActions() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
      {actions.map(({ href, title, text, icon: Icon, ai }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex h-full flex-col gap-3 rounded-xl border bg-card p-4 shadow-card transition-[box-shadow,transform] duration-300 ease-out-soft hover:-translate-y-0.5 hover:shadow-lift sm:flex-row sm:items-center sm:p-5"
          >
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-md",
                ai ? "bg-ai-soft text-ai" : "bg-primary-soft text-primary",
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block leading-snug font-semibold">{title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
