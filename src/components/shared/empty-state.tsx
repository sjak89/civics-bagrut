import { Inbox } from "lucide-react";

import Link from "@/components/shared/link";
import { Button } from "@/components/ui/button";

/** Says what will appear here, and how to make it appear. */
export function EmptyState({
  title,
  text,
  link,
}: {
  title: string;
  text: string;
  link?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-md bg-secondary text-muted-foreground">
        <Inbox className="size-6" strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-4 text-lg font-semibold">{title}</p>
      <p className="mt-1 max-w-[40ch] leading-relaxed text-muted-foreground">{text}</p>
      {link && (
        <Button asChild variant="secondary" className="mt-5">
          <Link href={link.href}>{link.label}</Link>
        </Button>
      )}
    </div>
  );
}
