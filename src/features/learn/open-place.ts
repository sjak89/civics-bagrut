/**
 * The lesson on the screen. The app keeps the pages before it in the document, hidden, and
 * another lesson there has parts with the same names.
 */
export const lessonRoot = (lessonId: string) =>
  document.querySelector<HTMLElement>(`[data-lesson="${CSS.escape(lessonId)}"]`);

/** Text inside a closed box is not on the screen, whatever its measured place says. */
export const isShown = (element: Element) => !element.closest("details:not([open])");

/** Opens every box around a place in the lesson, and scrolls to it. */
export function openPlace(element: Element | null | undefined, behavior?: ScrollBehavior) {
  if (!element) return;
  for (
    let box = element.closest("details");
    box;
    box = box.parentElement?.closest("details") ?? null
  ) {
    box.open = true;
  }
  element.scrollIntoView({ behavior, block: "start" });
}

export const openPart = (lessonId: string, id: string, behavior?: ScrollBehavior) =>
  openPlace(lessonRoot(lessonId)?.querySelector(`#${CSS.escape(id)}`), behavior);
