import { createServerClient } from "@supabase/ssr";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { routes } from "@/config/navigation";
import { env } from "@/lib/env";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

/** Everything else needs a signed-in student, so a new page is protected by default. */
const guestPages: string[] = [routes.login, routes.register, routes.forgotPassword];
const publicPaths = [
  ...guestPages,
  "/auth/confirm",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/recover",
  "/api/auth/register",
  "/api/auth/resend",
  "/api/version",
  "/api/jobs/run", // Called by the server itself; checks its secret.
];

/**
 * Refreshes the session and turns signed-out visitors away. Pages and API routes check
 * the user again, and the database enforces ownership with Row Level Security.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.supabaseUrl, env.supabaseKey, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  const { data, error } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  if (!signedIn && !publicPaths.includes(pathname)) {
    // Supabase is unreachable: let the page show its error screen instead of signing out.
    if (error && isAuthRetryableFetchError(error)) return response;
    if (pathname.startsWith("/api/")) {
      return finish(
        NextResponse.json(
          { error: { code: "unauthorized", message: "החיבור הסתיים. צריך להתחבר מחדש." } },
          { status: 401 },
        ),
      );
    }
    if (pathname === routes.resetPassword) return finish(redirectTo(routes.forgotPassword));
    const login = new URL(routes.login, request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return finish(NextResponse.redirect(login));
  }

  // `error` means that the session looked valid but the account did not load.
  if (signedIn && guestPages.includes(pathname) && !request.nextUrl.searchParams.has("error")) {
    return finish(redirectTo(routes.dashboard));
  }
  // The host lets browsers keep pages. After signing out, the Back button would then show the
  // page of the student before, without asking the server. Only for whole pages: what the app
  // fetches while it is open stays as fast as it was.
  if (signedIn && request.headers.get("sec-fetch-mode") === "navigate") {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;

  function redirectTo(path: string) {
    return NextResponse.redirect(new URL(path, request.url));
  }

  /** Carries refreshed or cleared session cookies over to a new response. */
  function finish(next: NextResponse) {
    response.cookies.getAll().forEach((cookie) => next.cookies.set(cookie));
    next.headers.set("Cache-Control", "private, no-store");
    return next;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|icons/|feed-media/|install/|splash/|sw.js|offline.html|robots.txt|manifest.webmanifest).*)",
  ],
};
