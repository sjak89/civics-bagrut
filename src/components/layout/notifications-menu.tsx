"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { AppNotification } from "@/types/domain";

export function NotificationsMenu({ notifications }: { notifications: AppNotification[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setSeen(true);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={seen ? "התראות" : "התראות, יש חדשות"}
          className="relative"
        >
          <Bell className="size-5!" />
          {!seen && notifications.length > 0 && (
            <span className="absolute end-2.5 top-2.5 size-2.5 rounded-full border-2 border-background bg-primary" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="font-semibold">התראות</h2>
          <Badge variant="warning">לדוגמה</Badge>
        </div>
        <ul className="p-2 pt-0">
          {notifications.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="block rounded-md p-3 transition-colors hover:bg-accent"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-[0.9375rem] font-medium">{item.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.timeLabel}</span>
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{item.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
