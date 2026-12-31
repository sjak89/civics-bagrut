import { ACCOUNT_KEY, DRAFTS_KEY, FEED_KEY } from "@/config/storage";

const read = () => {
  try {
    return localStorage.getItem(ACCOUNT_KEY);
  } catch {
    return null;
  }
};

/** Call after signing in or out, before the next page is loaded. */
export function announceAccountChange() {
  try {
    localStorage.setItem(ACCOUNT_KEY, crypto.randomUUID());
  } catch {
    // Without storage the other tabs notice at their next request.
  }
}

/**
 * Call when the student signs out. After a session that ended by itself the unsent answers stay:
 * each belongs to one round, which only its own student can open. What was seen in the feed goes too.
 */
export function forgetDrafts() {
  try {
    localStorage.removeItem(DRAFTS_KEY);
    localStorage.removeItem(FEED_KEY);
  } catch {
    // Then there are none.
  }
}

/**
 * Two students may share a device. A page that was opened for one of them is loaded again when
 * the other signs in: in another tab, once this one is looked at, or when the Back button brings it out of the memory.
 */
export function reloadOnAccountChange() {
  const opened = read();
  const check = () => {
    // Leaving a page hides it too, and a reload then would cancel the way to the next one.
    if (document.visibilityState === "visible" && read() !== opened) window.location.reload();
  };
  window.addEventListener("pageshow", check);
  document.addEventListener("visibilitychange", check);
  return () => {
    window.removeEventListener("pageshow", check);
    document.removeEventListener("visibilitychange", check);
  };
}
