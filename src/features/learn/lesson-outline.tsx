"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export interface OutlineItem {
  id: string;
  title: string;
}

/** The parts of the lesson: beside the text on a computer, a menu above it on a phone. */
export function LessonOutline({
  items,
  variant,
}: {
  items: OutlineItem[];
  variant: "side" | "menu";
}) {
  const [active, setActive] = useState<string | null>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const ids = items.map((item) => item.id).join(" ");

  useEffect(() => {
    if (variant !== "side") return;
    const headings = ids.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    const update = () => {
      const passed = headings.filter((heading) => heading.getBoundingClientRect().top < 160);
      setActive(passed.at(-1)?.id ?? null);
    };
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [ids, variant]);

  const links = (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          <a
            href={`#${item.id}`}
            aria-current={active === item.id ? "location" : undefined}
            onClick={() => menuRef.current?.removeAttribute("open")}
            className={cn(
              "flex min-h-10 items-center rounded-md px-3 text-[0.9375rem] transition-colors hover:bg-accent",
              active === item.id
                ? "bg-primary-soft font-medium text-primary"
                : "text-muted-foreground",
            )}
          >
            {item.title}
          </a>
        </li>
      ))}
    </ul>
  );

  if (variant === "side") {
    return (
      <nav aria-label="חלקי השיעור" className="sticky top-24 hidden self-start lg:block">
        <p className="mb-2 px-3 text-sm font-semibold">בשיעור הזה</p>
        {links}
      </nav>
    );
  }
  return (
    <details ref={menuRef} className="group rounded-xl border bg-card shadow-card lg:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-medium [&::-webkit-details-marker]:hidden">
        חלקי השיעור
        <ChevronDown
          className="size-5 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <nav aria-label="חלקי השיעור" className="px-1.5 pb-2">
        {links}
      </nav>
    </details>
  );
}
