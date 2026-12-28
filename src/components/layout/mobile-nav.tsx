"use client";

import { ChevronLeft, Ellipsis, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import * as React from "react";

import { LiquidLens } from "@/components/layout/liquid-lens";
import Link from "@/components/shared/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isActivePath, mobileMoreNav, mobilePrimaryNav } from "@/config/navigation";
import { cn } from "@/lib/utils";

const itemStyles =
  "relative z-1 block h-16 w-full rounded-full select-none [-webkit-touch-callout:none] focus-visible:-outline-offset-4";
const faceStyles =
  "flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] leading-tight font-medium";

const faces: { label: string; icon: LucideIcon }[] = [
  ...mobilePrimaryNav.map(({ label, shortLabel, icon }) => ({ label: shortLabel ?? label, icon })),
  { label: "עוד", icon: Ellipsis },
];
const more = faces.length - 1;
/** Far from the bar: the page has no item there. */
const nowhere = -9;
/** How far a finger moves before it slides and does not tap. */
const slide = 6;

export function MobileNav() {
  return (
    <React.Suspense fallback={<MobileNavBar pathname={null} />}>
      <ActiveMobileNav />
    </React.Suspense>
  );
}

function ActiveMobileNav() {
  return <MobileNavBar pathname={usePathname()} />;
}

function MobileNavBar({ pathname }: { pathname: string | null }) {
  const [open, setOpen] = React.useState(false);
  const isActive = (href: string) => pathname !== null && isActivePath(pathname, href);
  const moreActive = mobileMoreNav.some((item) => isActive(item.href));
  const primaryIndex = mobilePrimaryNav.findIndex((item) => isActive(item.href));
  const place = open || (primaryIndex < 0 && moreActive) ? more : primaryIndex;
  const { bar, handlers, firstPlace } = useLens(place < 0 ? nowhere : place);

  return (
    <nav
      ref={bar}
      {...handlers}
      aria-label="ניווט תחתון"
      style={{ viewTransitionName: "app-nav", "--place": firstPlace } as React.CSSProperties}
      className="lens-bar glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md touch-none rounded-full p-1 in-data-[keyboard=open]:hidden lg:hidden"
    >
      <span aria-hidden className="lens-glow" />
      <ul className="relative grid grid-cols-5">
        {mobilePrimaryNav.map(({ href }, index) => (
          <li key={href}>
            <Link
              href={href}
              move="go-tab"
              draggable={false}
              aria-current={isActive(href) ? "page" : undefined}
              className={itemStyles}
            >
              <Face index={index} />
            </Link>
          </li>
        ))}
        <li>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className={itemStyles}>
              <Face index={more} />
            </DialogTrigger>
            <DialogContent side="bottom">
              <DialogTitle>עוד באפליקציה</DialogTitle>
              <DialogDescription className="sr-only">קישורים לשאר העמודים</DialogDescription>
              <ul className="mt-4 divide-y divide-white/8">
                {mobileMoreNav.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setOpen(false)}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={cn(
                        "flex h-14 items-center gap-3 text-base font-medium",
                        isActive(href) && "text-primary",
                      )}
                    >
                      <Icon className="size-5 text-primary" aria-hidden />
                      <span className="flex-1">{label}</span>
                      <ChevronLeft className="size-4 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </DialogContent>
          </Dialog>
        </li>
        <Lens />
      </ul>
    </nav>
  );
}

/** An item as it looks outside the drop. The part that is under the drop is cut out of it. */
function Face({ index }: { index: number }) {
  const { label, icon: Icon } = faces[index];
  return (
    <span className={cn(faceStyles, "lens-hole")} style={{ "--i": index } as React.CSSProperties}>
      <Icon className="size-6" strokeWidth={1.8} aria-hidden />
      {label}
    </span>
  );
}

/** The drop. What is seen in it is a second, blue copy of the bar, so it grows as the drop does. */
function Lens() {
  return (
    <li aria-hidden className="lens">
      <span className="lens-window">
        <span className="lens-copy grid-cols-5 text-primary">
          {faces.map(({ label, icon: Icon }) => (
            <span
              key={label}
              data-label={label}
              className={cn(faceStyles, "after:content-[attr(data-label)]")}
            >
              <Icon className="size-6" strokeWidth={2.25} />
            </span>
          ))}
        </span>
      </span>
    </li>
  );
}

/**
 * Lets a finger slide the drop along the bar. Letting go over an item presses that item, so
 * a slide, a tap and a keyboard all open a page in the same way.
 */
function useLens(place: number) {
  const bar = React.useRef<HTMLElement>(null);
  const lens = React.useRef<LiquidLens | null>(null);
  const finger = React.useRef<{ id: number; x: number; slides: boolean } | null>(null);
  /** The browser also sends a click at the end of a slide. It is not a tap. */
  const ignoreClick = React.useRef(false);
  const [firstPlace] = React.useState(place);
  const lastPlace = React.useRef(place);

  React.useEffect(() => {
    if (!bar.current) return;
    const made = new LiquidLens(bar.current, lastPlace.current);
    lens.current = made;
    return () => made.stop();
  }, []);

  React.useEffect(() => {
    const before = lastPlace.current;
    lastPlace.current = place;
    if (finger.current) return;
    if (place === nowhere || before === nowhere) lens.current?.jump(place);
    else lens.current?.settle(place);
  }, [place]);

  /** The item under the finger. Past the ends the drop follows less and less. */
  function placeAt(x: number) {
    const box = bar.current!.getBoundingClientRect();
    const at = ((box.right - x) / box.width) * faces.length - 0.5;
    const inside = Math.min(Math.max(at, 0), more);
    const over = at - inside;
    return inside + (over * 0.18) / (1 + Math.abs(over));
  }

  const nearest = (at: number) => Math.min(Math.max(Math.round(at), 0), more);

  return {
    bar,
    firstPlace,
    handlers: {
      onPointerDown(event: React.PointerEvent) {
        ignoreClick.current = false;
        const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
        // The sheet of "עוד" is drawn elsewhere, but React passes its events through here.
        const isOnBar = bar.current?.contains(event.target as Node);
        if (event.button !== 0 || opensElsewhere || !isOnBar || finger.current) return;
        finger.current = { id: event.pointerId, x: event.clientX, slides: false };
        if (lastPlace.current === nowhere) lens.current?.jump(nearest(placeAt(event.clientX)));
        lens.current?.hold(nearest(placeAt(event.clientX)));
      },
      onPointerMove(event: React.PointerEvent) {
        const down = finger.current;
        if (down?.id !== event.pointerId) return;
        if (!down.slides && Math.abs(event.clientX - down.x) < slide) return;
        if (!down.slides) {
          down.slides = true;
          bar.current?.setPointerCapture(event.pointerId);
        }
        lens.current?.hold(placeAt(event.clientX));
      },
      onPointerUp(event: React.PointerEvent) {
        const down = finger.current;
        if (down?.id !== event.pointerId) return;
        finger.current = null;
        const chosen = nearest(down.slides ? lens.current!.landing : placeAt(event.clientX));
        if (!down.slides) return lens.current?.settle(chosen);
        if (chosen === lastPlace.current) {
          ignoreClick.current = true;
          return lens.current?.settle(chosen);
        }
        lens.current?.settle(chosen);
        bar.current
          ?.querySelectorAll<HTMLElement>(":scope > ul > li > :is(a, button)")
          [chosen].click();
        ignoreClick.current = true;
      },
      onPointerCancel(event: React.PointerEvent) {
        if (finger.current?.id !== event.pointerId) return;
        finger.current = null;
        if (lastPlace.current === nowhere) lens.current?.jump(nowhere);
        else lens.current?.settle(lastPlace.current);
      },
      onClickCapture(event: React.MouseEvent) {
        // A keyboard also sends a click, without a pointer before it.
        if (!ignoreClick.current || event.detail === 0) return;
        ignoreClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
      onDragStart: (event: React.DragEvent) => event.preventDefault(),
    },
  };
}
