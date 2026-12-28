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
    <ul aria-label="פעולות מהירות" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {actions.map(({ href, title, text, icon: Icon, ai }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex h-full items-center gap-3 rounded-xl bg-card p-3 shadow-card transition-[box-shadow,transform] duration-300 ease-out-soft hover:shadow-lift active:scale-[0.98] sm:p-4"
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-md",
                ai ? "bg-ai-soft text-ai" : "bg-primary-soft text-primary",
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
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
