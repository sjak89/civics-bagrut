"use client";

import { ChevronLeft, Ellipsis, type LucideIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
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
import { isActivePath, mobileMoreNav, mobilePrimaryNav, routes } from "@/config/navigation";
import { coast, FingerSpeed, resist } from "@/lib/motion";
import { cn } from "@/lib/utils";

const itemStyles =
  "relative z-1 block h-16 w-full rounded-full select-none [-webkit-touch-callout:none] focus-visible:-outline-offset-4";
/**
 * The longest name fits in one line, on the narrowest phones in smaller text. When the reader
 * makes text larger it breaks into two lines.
 */
const faceStyles =
  "flex h-16 flex-col items-center justify-center gap-0.5 pb-1 text-center text-[0.65rem] leading-tight font-medium text-balance max-[359px]:text-[0.5625rem]";

const faces: { label: string; icon: LucideIcon }[] = [
  ...mobilePrimaryNav.map(({ label, shortLabel, icon }) => ({ label: shortLabel ?? label, icon })),
  { label: "עוד", icon: Ellipsis },
];
const more = faces.length - 1;
/** Far from the bar: the page has no item there. */
const nowhere = -9;
interface Finger {
  id: number;
  x: number;
  /** From the finger to the middle of the drop, so the drop stays where it was caught. */
  offset: number;
  slides: boolean;
  speed: FingerSpeed;
}

/** The page itself and the pages of the bar load first. */
const TUTOR_AHEAD_MS = 2000;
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
  const pathname = usePathname();
  const router = useRouter();
  // The tutor is the slowest page of the sheet, so it does not wait until the sheet opens. A
  // request is sent only when the browser has no copy, for example after a save.
  React.useEffect(() => {
    const timer = window.setTimeout(
      () => router.prefetch(routes.tutor, { kind: "full" }),
      TUTOR_AHEAD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [pathname, router]);
  return <MobileNavBar pathname={pathname} />;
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
                      // Loaded when the sheet opens, before one of them is chosen.
                      prefetch
                      onClick={() => setOpen(false)}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={cn(
                        "-mx-3 flex h-14 items-center gap-3 rounded-md px-3 text-base font-medium active:bg-white/8",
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
  const finger = React.useRef<Finger | null>(null);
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

  /** The item under the finger, in the numbers of `place`. */
  function placeAt(x: number) {
    const box = bar.current!.getBoundingClientRect();
    return ((box.right - x) / box.width) * faces.length - 0.5;
  }

  const inside = (at: number) => Math.min(Math.max(at, 0), more);
  const nearest = (at: number) => Math.round(inside(at));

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
        const at = placeAt(event.clientX);
        const drop = lens.current!;
        if (lastPlace.current === nowhere) drop.jump(nearest(at));
        // A drop that was caught stays where it is under the finger. Otherwise it comes to it.
        const isCaught = Math.abs(at - drop.place) < 0.5;
        const speed = new FingerSpeed();
        speed.add(at, event.timeStamp);
        finger.current = {
          id: event.pointerId,
          x: event.clientX,
          offset: isCaught ? drop.place - at : 0,
          slides: false,
          speed,
        };
        drop.hold(isCaught ? drop.place : nearest(at));
      },
      onPointerMove(event: React.PointerEvent) {
        const down = finger.current;
        if (down?.id !== event.pointerId) return;
        const at = placeAt(event.clientX);
        down.speed.add(at, event.timeStamp);
        if (!down.slides && Math.abs(event.clientX - down.x) < slide) return;
        if (!down.slides) {
          down.slides = true;
          bar.current?.setPointerCapture(event.pointerId);
        }
        const wanted = at + down.offset;
        lens.current?.slide(inside(wanted) + resist(wanted - inside(wanted), 0.5));
      },
      onPointerUp(event: React.PointerEvent) {
        const down = finger.current;
        if (down?.id !== event.pointerId) return;
        finger.current = null;
        const at = placeAt(event.clientX);
        if (!down.slides) return lens.current?.settle(nearest(at));
        const speed = down.speed.get(event.timeStamp);
        const chosen = nearest(at + down.offset + coast(speed));
        lens.current?.settle(chosen, speed);
        if (chosen !== lastPlace.current) {
          bar.current
            ?.querySelectorAll<HTMLElement>(":scope > ul > li > :is(a, button)")
            [chosen].click();
        }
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
