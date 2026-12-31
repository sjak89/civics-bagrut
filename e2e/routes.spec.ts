import { expect, test } from "@playwright/test";

import { expectFits, openBoxes } from "./layout";

const routes = [
  "/",
  "/learn",
  "/learn/human-rights",
  "/learn/human-rights/human-rights-1",
  "/learn/saved",
  "/practice",
  "/tutor",
  "/oral-exam",
  "/feed",
  "/simulator",
  "/materials",
  "/statistics",
  "/statistics/history",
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

        await expectFits(page);
        await openBoxes(page);
        await expectFits(page);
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
  for (const path of [
    "/nope",
    "/learn/nope",
    "/learn/human-rights/nope",
    "/practice/rounds/nope",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
  }
});

test.describe("a link that is sent to a friend", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test("shows the name and a picture of the app", async ({ request, baseURL }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain('property="og:title" content="בגרות באזרחות"');
    const image = html.match(/property="og:image" content="([^"]+)"/)![1];
    expect(image.startsWith(baseURL!)).toBe(true);
    const picture = await request.get(image);
    expect(picture.headers()["content-type"]).toBe("image/jpeg");
  });
});
