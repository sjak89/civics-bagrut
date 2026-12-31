"use client";

import { ChartColumn, LogOut, Settings, UserRound } from "lucide-react";
import { useState } from "react";

import Link from "@/components/shared/link";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { routes } from "@/config/navigation";
import { announceAccountChange, forgetDrafts } from "@/lib/account-change";
import { callApi } from "@/lib/api/client";
import { usePreferences } from "@/lib/preferences";
import type { Profile } from "@/types/domain";

export function ProfileMenu({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = usePreferences(profile.preferences).displayName.trim();

  async function signOut() {
    setSigningOut(true);
    setError(null);
    const result = await callApi("/api/auth/logout");
    // A full page load, so nothing of this account stays in memory.
    if (result.ok) {
      announceAccountChange();
      forgetDrafts();
      return window.location.assign(routes.login);
    }
    setSigningOut(false);
    setError(result.message);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`תפריט פרופיל: ${name || "החשבון שלי"}`}
        className="flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-full transition-colors hover:bg-accent sm:ps-1 sm:pe-4"
      >
        <Avatar name={name} />
        <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
          {name || "החשבון שלי"}
        </span>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2">
        <div className="ps-3 pe-11 pt-2 pb-3">
          <p className="truncate font-semibold">{name || "החשבון שלי"}</p>
          <p className="mt-0.5 truncate text-sm text-muted-foreground">
            <bdi>{profile.email}</bdi>
          </p>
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
          <li>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className="flex h-11 w-full items-center gap-3 rounded-md px-3 text-[0.9375rem] transition-colors hover:bg-accent disabled:opacity-50"
            >
              <LogOut className="size-[1.125rem] text-muted-foreground" aria-hidden />
              {signingOut ? "מתנתקים" : "התנתקות"}
            </button>
          </li>
        </ul>
        {error && (
          <p role="alert" className="px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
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
