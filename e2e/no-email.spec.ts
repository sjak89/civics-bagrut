import { expect, test } from "@playwright/test";

import { createStudent } from "./support";

// Runs against a server with EMAILS_ENABLED=false. See playwright.config.ts.

test("without emails, the app does not offer a password reset", async ({ page, baseURL }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "שכחתי את הסיסמה" }).click();
  await expect(page.getByRole("heading", { name: "אי אפשר לשחזר סיסמה כרגע" })).toBeVisible();
  await expect(page.getByRole("button", { name: "שליחת קישור" })).toHaveCount(0);

  const { email } = await createStudent();
  const response = await page.request.post("/api/auth/recover", {
    data: { email },
    headers: { origin: baseURL! },
  });
  expect(response.status()).toBe(503);

  await page.goto("/register");
  await expect(page.getByText("אי אפשר לשחזר סיסמה כרגע")).toBeVisible();
});

test("a taken address is explained when Supabase reports it", async ({ page }) => {
  test.skip(!process.env.CONFIRMATIONS_OFF, "Needs a Supabase with email confirmation off");
  const { email } = await createStudent();
  await page.goto("/register");
  await page.getByLabel("שם").fill("זר");
  await page.getByRole("textbox", { name: "מייל" }).fill(email);
  await page.getByLabel("סיסמה", { exact: true }).fill("Another-Secret-55");
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("כבר יש חשבון");

  await page.getByRole("textbox", { name: "מייל" }).fill(`new-${email}`);
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "מה לומדים היום?" })).toBeVisible();
});
