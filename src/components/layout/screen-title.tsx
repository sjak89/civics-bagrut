"use client";

import { ArrowRight } from "lucide-react";
import { usePathname } from "next/navigation";

import { Brand } from "@/components/layout/brand";
import Link from "@/components/shared/link";
import { routes } from "@/config/navigation";

interface Screen {
  title: string;
  /** Where the back button leads. A screen of the bottom bar or of its menu has none. */
  back?: string;
}

const screens: Record<string, Screen> = {
  [routes.learn]: { title: "למידה" },
  [routes.savedPlaces]: { title: "סימניות", back: routes.learn },
  [routes.practice]: { title: "תרגול" },
  [routes.oralExam]: { title: "בחינה בעל פה" },
  [routes.feed]: { title: "פיד" },
  [routes.simulator]: { title: "סימולטור בגרות" },
  [routes.tutor]: { title: "המורה האישי" },
  [routes.materials]: { title: "חומרי לימוד" },
  [routes.knowledge]: { title: "בסיס הידע", back: routes.materials },
  [routes.statistics]: { title: "ההתקדמות שלי" },
  [routes.history()]: { title: "היסטוריה", back: routes.statistics },
  [routes.settings]: { title: "הגדרות" },
};

/** Screens whose own name is in the page: the bar says where the back button leads. */
function innerScreen(pathname: string): Screen | undefined {
  const [part, id, page] = pathname.split("/").filter(Boolean);
  if (!id) return undefined;
  if (part === "learn")
    return page
      ? { title: "לפרק", back: routes.chapter(id) }
      : { title: "הפרקים", back: routes.learn };
  if (part === "practice") return { title: "תרגול", back: routes.practice };
  if (part === "oral-exam") return { title: "בחינה בעל פה", back: routes.oralExam };
  if (part === "simulator") return { title: "סימולטור בגרות", back: routes.simulator };
  if (part === "materials") {
    if (id === "knowledge") return { title: "בסיס הידע", back: routes.knowledge };
    return page
      ? { title: "לעמוד הקובץ", back: routes.document(id) }
      : { title: "חומרי לימוד", back: routes.materials };
  }
  return undefined;
}

/**
 * The start of the top bar on a phone, as in an installed app: the name of the screen, and on an
 * inner screen the way back. Only the home screen shows the name of the app.
 */
export function ScreenTitle() {
  const pathname = usePathname();
  const named = screens[pathname];
  const screen = named ?? innerScreen(pathname);

  if (!screen) return <Brand />;
  if (!screen.back)
    return (
      // The page has the same words as its heading, for whoever does not see the bar.
      <p aria-hidden className="truncate text-screen-title font-extrabold tracking-tight">
        {screen.title}
      </p>
    );
  return (
    <Link
      href={screen.back}
      move="go-back"
      aria-label={named ? `חזרה מהמסך ${screen.title}` : `חזרה: ${screen.title}`}
      className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-full pe-2 transition-[scale] duration-200 ease-spring active:scale-95"
    >
      <span className="glass relative grid size-11 shrink-0 place-items-center rounded-full">
        <ArrowRight className="size-5" aria-hidden />
      </span>
      <span
        className={named ? "truncate text-[min(1.125rem,5.4vw)] font-bold" : "truncate font-medium"}
      >
        {screen.title}
      </span>
    </Link>
  );
}
