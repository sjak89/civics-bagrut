"use client";

import { ChartColumn, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { routes } from "@/config/navigation";
import { usePreferences } from "@/lib/preferences";

export function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const { displayName } = usePreferences();
  const name = displayName.trim();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="תפריט פרופיל"
        className="flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-full transition-colors hover:bg-accent sm:ps-1 sm:pe-4"
      >
        <Avatar name={name} />
        <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
          {name || "אורח"}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2">
        <div className="px-3 pt-2 pb-3">
          <p className="truncate font-semibold">{name || "אורח"}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">עדיין אין חשבונות משתמש במערכת</p>
        </div>
        <ul className="border-t pt-2">
          {[
            { href: routes.statistics, label: "ההתקדמות שלי", icon: ChartColumn },
            { href: routes.settings, label: "הגדרות", icon: Settings },
          ].map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpen(false)}
                className="flex h-11 items-center gap-3 rounded-md px-3 text-[0.9375rem] transition-colors hover:bg-accent"
              >
                <Icon className="size-[1.125rem] text-muted-foreground" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span
      className="grid size-9 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary"
      aria-hidden
    >
      {name ? name.slice(0, 1) : <UserRound className="size-[1.125rem]" />}
    </span>
  );
}
