/*
 * The browser keeps pages that were opened or loaded ahead (see src/lib/kept.ts). A save makes
 * them old. callApi reports every save here, and KeepFresh has them loaded again.
 */

/** Calls that change nothing a page shows, or that repeat all the time. */
const quiet =
  /\/(study-time|position|status|turns|messages|note|connect|help|voice|films?|reminders|auth\/\w+)$/;

let isOld = false;
const listeners = new Set<() => void>();

/** `from` is the page that saved. When the student already left it, the new page is old as well. */
export function reportSave(path: string, from: string) {
  if (quiet.test(path)) return;
  isOld = true;
  if (window.location.pathname !== from) listeners.forEach((listener) => listener());
}

/** Whether something was saved since the last time this was asked. */
export function takeSaves() {
  const wasOld = isOld;
  isOld = false;
  return wasOld;
}

export function onLateSave(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
