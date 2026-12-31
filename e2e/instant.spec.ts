import { expect, test } from "./student";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("the pages of the bar open without waiting for the server", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // From here on the server never answers, so only what is already on the device can be shown.
  await page.route(/_rsc=/, () => {});
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  for (const [link, title] of [
    ["למידה", "מרכז הלמידה"],
    ["תרגול", "תרגול"],
    ["בעל פה", "בחינה בעל פה"],
    ["פיד", "פיד"],
    ["בית", "שלום, בוא נתקדם לקראת הבגרות!"],
  ]) {
    await bar.getByRole("link", { name: link }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("status", { name: "העמוד נטען" })).toBeHidden();
  }
});

test("a page that was loaded ahead shows what was saved since", async ({ page }) => {
  await page.goto("/learn/human-rights");
  await page.waitForLoadState("networkidle");
  const points = page.getByRole("link", { name: /נקודות\. לשיעורים/ });
  await expect(points).toHaveText("0");
  await page
    .getByRole("checkbox", { name: /השלמת השיעור/ })
    .first()
    .click();
  // At once, before the server could answer.
  await page
    .getByRole("navigation", { name: "ניווט תחתון" })
    .getByRole("link", { name: "למידה" })
    .click();
  await expect(points).toHaveText("50");
  await expect(page.getByRole("main").getByText("1 מתוך 51 שיעורים הושלמו")).toBeVisible();
});

test("a finished lesson shows in learning, at home and in the progress", async ({ page }) => {
  // All of these pages are on the device before the lesson is finished.
  await page.goto("/statistics");
  await expect(page.getByText("שיעורים שהושלמו").filter({ visible: true }).first()).toBeVisible();
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  const main = page.getByRole("main");
  await bar.getByRole("link", { name: "בית" }).click();
  await expect(main.getByText("הרקע ההיסטורי").filter({ visible: true }).first()).toBeVisible();
  await bar.getByRole("link", { name: "למידה" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "מרכז הלמידה" })).toBeVisible();
  await main.getByRole("link", { name: /^פרק 1 / }).click();
  await page.getByRole("checkbox", { name: "השלמת השיעור הרקע ההיסטורי" }).click();

  await bar.getByRole("link", { name: "למידה" }).click();
  await expect(main.getByText("1 מתוך 51 שיעורים הושלמו")).toBeVisible();
  await bar.getByRole("link", { name: "בית" }).click();
  await expect(
    main.getByText("החלטה 181 של האו״ם", { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await bar.getByRole("button", { name: "עוד" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "ההתקדמות שלי" }).click();
  await expect(main).toContainText(/שיעורים שהושלמו\s*1(?!\d)|1\s*שיעורים שהושלמו/);
});

test("coming back without a connection does not lose what was typed", async ({ page }) => {
  await page.clock.install();
  await page.goto("/tutor");
  const box = page.getByRole("textbox", { name: "ההודעה שלך" }).or(page.locator("main textarea"));
  await box.first().fill("מה זה שלטון החוק?");
  await page.context().setOffline(true);
  const show = (state: string) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await show("hidden");
  await page.clock.fastForward("06:00");
  await show("visible");
  await page.waitForTimeout(1500);
  await expect(box.first()).toHaveValue("מה זה שלטון החוק?");

  // With the connection the page loads its new numbers, and still keeps the words.
  const loaded = page.waitForRequest((request) => request.headers()["rsc"] === "1");
  await page.context().setOffline(false);
  await loaded;
  await expect(box.first()).toHaveValue("מה זה שלטון החוק?");
});

test("a new version waits for a question that is being written", async ({ page }) => {
  await page.route("**/api/version", (route) => route.fulfill({ json: { version: "newer" } }));
  await page.goto("/tutor");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => Object.assign(window, { isOldCopy: true }));
  await page.locator("main textarea").fill("מה זה שלטון החוק?");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => "isOldCopy" in window)).toBe(true);
  await expect(page.locator("main textarea")).toHaveValue("מה זה שלטון החוק?");
});
