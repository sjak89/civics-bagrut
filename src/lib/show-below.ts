/**
 * Brings something that just appeared into view, when it begins below the screen. How much room it
 * needs from the bars is in its `scroll-m*` classes.
 */
export function showBelow(element: HTMLElement | null) {
  const isCalm =
    document.documentElement.dataset.reduceMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView({ block: "nearest", behavior: isCalm ? "auto" : "smooth" });
}
