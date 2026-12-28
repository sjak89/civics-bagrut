import { expect, type Page } from "@playwright/test";

/** Nothing sticks out of the screen, and on a phone everything is large enough to tap. */
export async function expectFits(page: Page) {
  // Elements outside the viewport, unless an ancestor scrolls or clips them.
  const overflowing = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const contained = (element: Element) => {
      for (let node = element.parentElement; node; node = node.parentElement) {
        if (getComputedStyle(node).overflowX !== "visible") return true;
      }
      return false;
    };
    return [...document.querySelectorAll("main *, header *, nav *")]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 1 && (box.left < -1 || box.right > width + 1) && !contained(element);
      })
      .map((element) => `${element.tagName} ${element.className}`)
      .slice(0, 5);
  });
  expect(overflowing).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );

  if (page.viewportSize()!.width < 500) {
    const small = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "main a, main button, header a, header button, nav a, nav button",
        ),
      ]
        .filter((element) => {
          const box = element.getBoundingClientRect();
          // A target of 44px measures 39.99 when it starts at a fraction of a pixel.
          return (
            box.width > 1 &&
            (box.height < 43.5 || box.width < 24) &&
            element.getAttribute("role") !== "switch"
          );
        })
        .map((element) => `${element.textContent} ${element.getAttribute("aria-label")}`),
    );
    expect(small, "touch targets under 44px").toEqual([]);
  }
}

/** Opens everything on the page that waits in a closed box. */
export async function openBoxes(page: Page) {
  await page.waitForLoadState("networkidle"); // The boxes stream in after the page itself.
  await page.locator("main details").evaluateAll((boxes: HTMLDetailsElement[]) =>
    boxes.forEach((box) => {
      box.open = true;
    }),
  );
}
