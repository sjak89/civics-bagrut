import { expect, test } from "@playwright/test";

const routes = [
  "/",
  "/learn",
  "/learn/human-rights",
  "/learn/human-rights/human-rights-1",
  "/learn/saved",
  "/practice",
  "/practice/multiple-choice",
  "/practice/open",
  "/practice/flashcards",
  "/practice/mixed",
  "/tutor",
  "/oral-exam",
  "/simulator",
  "/materials",
  "/statistics",
  "/settings",
];

const viewports = {
  "iPhone SE": { width: 320, height: 568 },
  "iPhone 13 mini": { width: 375, height: 812 },
  "iPhone 16": { width: 393, height: 852 },
  "iPhone 16 Pro Max": { width: 440, height: 956 },
  tablet: { width: 820, height: 1180 },
  "small laptop": { width: 1024, height: 768 },
  desktop: { width: 1440, height: 900 },
};

for (const [name, viewport] of Object.entries(viewports)) {
  test.describe(name, () => {
    test.use({ viewport });
    for (const route of routes) {
      test(`${route} renders right to left without overflow`, async ({ page }) => {
        const errors: string[] = [];
        page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
        page.on("pageerror", (error) => errors.push(error.message));

        const response = await page.goto(route);
        expect(response?.status()).toBe(200);
        await page.waitForLoadState("networkidle");

        await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        await expect(page.locator("html")).toHaveAttribute("lang", "he");
        await expect(page.locator("main h1")).toHaveCount(1);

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
              return (
                box.width > 1 && (box.left < -1 || box.right > width + 1) && !contained(element)
              );
            })
            .map((element) => `${element.tagName} ${element.className}`)
            .slice(0, 5);
        });
        expect(overflowing).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
          viewport.width,
        );

        if (viewport.width < 500) {
          const small = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                "main a, main button, header a, header button, nav a, nav button",
              ),
            ]
              .filter((element) => {
                const box = element.getBoundingClientRect();
                return (
                  box.width > 1 &&
                  (box.height < 40 || box.width < 24) &&
                  element.getAttribute("role") !== "switch"
                );
              })
              .map((element) => `${element.textContent} ${element.getAttribute("aria-label")}`),
          );
          expect(small, "touch targets under 40px").toEqual([]);
        }
        expect(errors).toEqual([]);
      });
    }
  });
}

test("every internal link resolves", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const route of routes) {
    await page.goto(route);
    const hrefs = await page
      .locator("a[href^='/']")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
    hrefs.forEach((href) => seen.add(href));
  }
  const statuses = await Promise.all(
    [...seen].map(async (href) => [href, (await request.get(href)).status()]),
  );
  expect(statuses.filter(([, status]) => status !== 200)).toEqual([]);
});

test("unknown addresses show the Hebrew 404", async ({ page }) => {
  for (const path of ["/nope", "/learn/nope", "/learn/human-rights/nope", "/practice/nope"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
  }
});
