import "server-only";

import { cacheLife } from "next/cache";
import { connection } from "next/server";

/**
 * For a `"use cache: private"` read. The browser keeps the page made from it for this student, so
 * the page is ready before it is opened and moving between pages does not wait for the server.
 * `router.refresh()` drops all that is kept, and callApi asks for one after every save.
 * Shorter than 5 minutes, and Next.js leaves the data out of what it loads ahead.
 */
export function keep() {
  cacheLife({ stale: 30 * 60, revalidate: 30 * 60, expire: 60 * 60 });
}

/**
 * For everything else, such as an exam that is running: it is read when the page opens and never
 * ahead. Without this, loading such a page ahead fails, because Supabase reads the clock.
 */
export const readNow = connection;
