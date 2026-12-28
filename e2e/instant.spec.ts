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
    ["בחינה", "בחינה בעל פה"],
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
