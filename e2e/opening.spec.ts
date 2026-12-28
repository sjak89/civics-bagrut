import { devices, type Browser } from "@playwright/test";

import { expect, test } from "./student";

// The opening of the app on a phone, and the outlines that stand in for a page that is loading.

type Options = Parameters<Browser["newContext"]>[0];

async function openPhone(browser: Browser, name: string, options: Options = {}) {
  const { defaultBrowserType, ...phone } = devices[name];
  void defaultBrowserType;
  const context = await browser.newContext({ ...phone, locale: "he-IL", ...options });
  return { context, page: await context.newPage() };
}

for (const device of ["iPhone 15 Pro", "iPhone SE", "Galaxy S24"]) {
  test(`${device}: the opening takes four seconds, and does not return after a reload`, async ({
    browser,
    baseURL,
  }) => {
    const { context, page } = await openPhone(browser, device, { baseURL });
    await page.goto("/login");
    const opening = page.locator("#opening");
    await expect(opening).toBeVisible();
    const length = await opening.evaluate((element) =>
      Math.max(
        ...element
          .getAnimations({ subtree: true })
          .map((animation) => Number(animation.effect!.getComputedTiming().endTime)),
      ),
    );
    expect(length).toBe(4000);

    // Just before it leaves, the whole name is on the screen.
    const outside = await opening.evaluate((element) => {
      element.getAnimations({ subtree: true }).forEach((animation) => {
        animation.pause();
        animation.currentTime = 3500;
      });
      const outside = [...element.querySelectorAll(".opening-stick, .opening-letter")].filter(
        (piece) => {
          const box = piece.getBoundingClientRect();
          return box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight;
        },
      );
      element.getAnimations({ subtree: true }).forEach((animation) => animation.play());
      return outside.length;
    });
    expect(outside).toBe(0);

    await expect(opening).toBeHidden({ timeout: 3000 });
    await expect(page.locator("html")).not.toHaveAttribute("data-opening");
    await page.reload();
    await expect(page.getByRole("button", { name: "כניסה" })).toBeVisible();
    await expect(opening).toBeHidden();
    await context.close();
  });
}

test("a press ends the opening at once", async ({ browser, baseURL }) => {
  const { context, page } = await openPhone(browser, "Galaxy S24", { baseURL });
  await page.goto("/login");
  await page.touchscreen.tap(180, 300);
  await expect(page.locator("#opening")).toBeHidden({ timeout: 1000 });
  await context.close();
});

test("the opening ends even when the code of the app never arrives", async ({
  browser,
  baseURL,
}) => {
  const { context, page } = await openPhone(browser, "iPhone 15 Pro", { baseURL });
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  await page.goto("/login");
  await expect(page.locator("#opening")).toBeVisible();
  await expect(page.locator("#opening")).toBeHidden({ timeout: 5500 });
  await context.close();
});

test("a computer, less motion and an exam open without it", async ({ browser, baseURL, page }) => {
  await page.goto("/login");
  await expect(page.locator("#opening")).toBeHidden();

  const calm = await openPhone(browser, "iPhone 15 Pro", { baseURL, reducedMotion: "reduce" });
  await calm.page.goto("/login");
  await expect(calm.page.locator("#opening")).toBeHidden();
  await calm.context.close();

  const storageState = await page.context().storageState();
  const exam = await openPhone(browser, "iPhone 15 Pro", { baseURL, storageState });
  await exam.page.goto("/simulator/00000000-0000-4000-8000-000000000000/take");
  await expect(exam.page.locator("#opening")).toBeHidden();
  await exam.context.close();
});

test("the choice of less motion in the settings also stops the opening", async ({
  browser,
  baseURL,
  context,
}) => {
  const storageState = await context.storageState();
  const phone = await openPhone(browser, "iPhone 15 Pro", { baseURL, storageState });
  await phone.page.goto("/settings");
  await expect(phone.page.locator("#opening")).toBeHidden({ timeout: 6000 });
  await phone.page.getByRole("switch", { name: "הפחתת תנועה" }).click();
  // Another window is another visit to the app.
  const again = await phone.context.newPage();
  await again.goto("/login");
  await expect(again.locator("#opening")).toBeHidden();
  await phone.context.close();
});

test("every page shows its outline until its content arrives", async ({
  browser,
  baseURL,
  context,
}) => {
  const storageState = await context.storageState();
  // Without scripts the content that streams in is never put in its place, so the outline stays.
  const phone = await openPhone(browser, "iPhone 15 Pro", {
    baseURL,
    storageState,
    javaScriptEnabled: false,
  });
  for (const path of [
    "/",
    "/learn",
    "/learn/human-rights",
    "/learn/saved",
    "/practice",
    "/tutor",
    "/oral-exam",
    "/simulator",
    "/materials",
    "/materials/knowledge",
    "/statistics",
    "/statistics/history",
    "/settings",
  ]) {
    await phone.page.goto(path);
    const outline = phone.page.locator("main [role=status]").first();
    await expect(outline, path).toBeVisible();
    expect(await outline.locator(".shimmer").count(), path).toBeGreaterThan(4);
    const width = await phone.page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, path).toBeLessThanOrEqual(393);
  }
  await phone.context.close();
});
