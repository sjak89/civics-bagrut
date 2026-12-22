import { expect, test } from "@playwright/test";

import {
  admin,
  createStudent,
  directClient,
  fillLogin,
  linkFromEmail,
  newEmail,
  openAs,
  password,
  signIn,
  supabaseUrl,
} from "./support";

test("register, confirm by email, log out and log in again", async ({ page, baseURL }) => {
  const email = newEmail();
  await page.goto("/register");
  await page.getByLabel("שם").fill("  דנה ");
  await page.getByRole("textbox", { name: "מייל" }).fill(email);
  await page.getByLabel("סיסמה", { exact: true }).fill(password);
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await expect(page.getByRole("heading", { name: "נשאר רק לאשר את המייל" })).toBeVisible();

  // The account works only after the address is confirmed.
  await page.goto("/login");
  await fillLogin(page, email, password);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("הכתובת עוד לא אושרה");
  await page.getByRole("button", { name: "שליחת המייל שוב" }).click();
  await expect(page.getByText("נשלח מייל לפני רגע")).toBeVisible();

  const link = await linkFromEmail(email, "אישור ההרשמה", baseURL!);
  await page.goto(link);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByText("דנה")).toBeVisible();

  const { data } = await admin
    .from("users")
    .select("id, profiles (display_name)")
    .eq("email", email);
  expect(data).toHaveLength(1);
  expect(data![0].profiles).toEqual({ display_name: "דנה" });

  await page.getByRole("button", { name: "תפריט פרופיל" }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole("button", { name: "התנתקות" }).click();
  await expect(page).toHaveURL("/login");
  expect((await page.context().cookies()).filter((c) => c.name.startsWith("sb-"))).toEqual([]);

  await page.goto("/statistics");
  await expect(page).toHaveURL("/login?next=%2Fstatistics");
  await fillLogin(page, email, password);
  await expect(page).toHaveURL("/statistics");
  await expect(page.getByRole("heading", { level: 1, name: "ההתקדמות שלי" })).toBeVisible();

  // Signed-in students do not see the login page, and a used link does not work twice.
  await page.goto("/login");
  await expect(page).toHaveURL("/");
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByText("הקישור לא תקף יותר")).toBeVisible();
});

test("wrong details give one message that does not reveal accounts", async ({ page }) => {
  const student = await createStudent();
  await page.goto("/login");
  for (const [email, secret] of [
    [student.email, "wrong-password"],
    [newEmail(), password],
  ]) {
    await fillLogin(page, email, secret);
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "המייל או הסיסמה לא נכונים.",
    );
  }
});

test("registering an existing address looks the same as a new one", async ({ page }) => {
  const student = await createStudent();
  await page.goto("/register");
  await page.getByLabel("שם").fill("זר");
  await page.getByRole("textbox", { name: "מייל" }).fill(student.email);
  await page.getByLabel("סיסמה", { exact: true }).fill(password);
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await expect(page.getByRole("heading", { name: "נשאר רק לאשר את המייל" })).toBeVisible();
});

test("password recovery replaces the password and signs out other devices", async ({
  page,
  baseURL,
}) => {
  const { email } = await createStudent();
  const otherDevice = await directClient(email);
  const newPassword = "Hadash-Legamrei-77";

  await page.goto("/login");
  await page.getByRole("link", { name: "שכחתי את הסיסמה" }).click();
  await expect(page.getByRole("heading", { name: "שכחת את הסיסמה?" })).toBeVisible();
  await page.getByRole("textbox", { name: "מייל" }).fill(email);
  await page.getByRole("button", { name: "שליחת קישור" }).click();
  await expect(page.getByRole("heading", { name: "כדאי לבדוק את המייל" })).toBeVisible();

  await page.goto(await linkFromEmail(email, "בחירת סיסמה חדשה", baseURL!));
  await expect(page).toHaveURL("/reset-password");
  await page.getByLabel("סיסמה חדשה").fill(newPassword);
  await page.getByRole("button", { name: "שמירת הסיסמה" }).click();
  await expect(page).toHaveURL("/");

  const login = (secret: string) =>
    page.request.post("/api/auth/login", {
      headers: { Origin: baseURL! },
      data: { email, password: secret },
    });
  expect((await login(password)).status()).toBe(401);
  expect((await login(newPassword)).status()).toBe(200);
  expect((await otherDevice.auth.refreshSession()).error).not.toBeNull();
});

test("the default Supabase email links work too", async ({ page, baseURL }) => {
  // Hosted projects without their own mail server cannot use our templates. The default
  // ones link to Supabase, which verifies the token and returns with a code.
  const defaultLink = async (email: string, subject: string, type: string, target: string) => {
    const ours = new URL(await linkFromEmail(email, subject, baseURL!));
    const link = new URL("/auth/v1/verify", supabaseUrl);
    link.searchParams.set("token", ours.searchParams.get("token_hash")!);
    link.searchParams.set("type", type);
    link.searchParams.set("redirect_to", baseURL + target);
    return link.href;
  };

  const email = newEmail();
  await page.goto("/register");
  await page.getByLabel("שם").fill("רון");
  await page.getByRole("textbox", { name: "מייל" }).fill(email);
  await page.getByLabel("סיסמה", { exact: true }).fill(password);
  await page.getByRole("button", { name: "יצירת חשבון" }).click();
  await expect(page.getByRole("heading", { name: "נשאר רק לאשר את המייל" })).toBeVisible();
  await page.goto(await defaultLink(email, "אישור ההרשמה", "signup", "/auth/confirm"));
  await expect(page).toHaveURL(baseURL + "/");
  await expect(page.getByRole("banner").getByText("רון")).toBeVisible();

  const student = await createStudent();
  await page.context().clearCookies();
  await page.goto("/forgot-password");
  await page.getByRole("textbox", { name: "מייל" }).fill(student.email);
  await page.getByRole("button", { name: "שליחת קישור" }).click();
  await expect(page.getByRole("heading", { name: "כדאי לבדוק את המייל" })).toBeVisible();
  await page.goto(
    await defaultLink(student.email, "בחירת סיסמה חדשה", "recovery", "/auth/confirm?type=recovery"),
  );
  await expect(page).toHaveURL("/reset-password");
  await page.getByLabel("סיסמה חדשה").fill("Hadash-Legamrei-78");
  await page.getByRole("button", { name: "שמירת הסיסמה" }).click();
  await expect(page).toHaveURL("/");
});

test("a session that began with a password cannot set a new one", async ({ browser, baseURL }) => {
  const { context } = await openAs(browser, baseURL!);
  const response = await context.request.post("/api/auth/password", {
    headers: { Origin: baseURL! },
    data: { password: "another-password-1" },
  });
  expect(response.status()).toBe(403);
  await context.close();
});

test("the session survives a restart and is hidden from scripts", async ({ browser, baseURL }) => {
  const first = await openAs(browser, baseURL!, "יעל");
  await first.page.goto("/");
  expect(await first.page.evaluate(() => document.cookie)).not.toContain("sb-");
  const cookies = (await first.context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  for (const cookie of cookies) {
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Lax");
    expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 30 * 86_400);
  }
  const storageState = await first.context.storageState();
  await first.context.close();

  const second = await browser.newContext({ baseURL, storageState });
  const page = await second.newPage();
  await page.goto("/");
  await expect(page.getByRole("banner").getByText("יעל")).toBeVisible();
  await second.close();
});

test("every page sends a signed-out visitor to the login page", async ({ page }) => {
  for (const path of [
    "/",
    "/learn",
    "/learn/human-rights",
    "/practice",
    "/practice/rounds/00000000-0000-4000-8000-000000000001",
    "/tutor",
    "/oral-exam",
    "/simulator",
    "/materials",
    "/statistics",
    "/settings",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  await page.goto("/reset-password");
  await expect(page).toHaveURL("/forgot-password");
});

const privateEndpoints = [
  ["PATCH", "/api/profile", { displayName: "x" }],
  ["POST", "/api/study-time", { seconds: 30 }],
  ["PUT", "/api/lessons/democracy-1/progress", { completed: true }],
  ["POST", "/api/practice/rounds", {}],
  ["POST", "/api/practice/rounds/00000000-0000-4000-8000-000000000001/answers", {}],
  ["POST", "/api/auth/password", { password }],
] as const;

test("private endpoints refuse strangers, other sites and bad input", async ({
  request,
  browser,
  baseURL,
}) => {
  const { context } = await openAs(browser, baseURL!);
  for (const [method, path, data] of privateEndpoints) {
    const headers = { Origin: baseURL! };
    expect((await request.fetch(path, { method, data, headers })).status(), path).toBe(401);
    for (const Origin of ["https://evil.example", "null"]) {
      const response = await context.request.fetch(path, { method, data, headers: { Origin } });
      expect(response.status(), `${path} from ${Origin}`).toBe(403);
    }
    expect((await context.request.fetch(path, { method, data })).status()).toBe(403);
    const bad = await context.request.fetch(path, { method, data: { nope: 1 }, headers });
    expect([400, 403], path).toContain(bad.status());
  }
  await context.close();
});

test("login never leads to another site", async ({ page, baseURL }) => {
  const student = await createStudent();
  for (const next of ["//evil.example", "/\\evil.example", "https://evil.example"]) {
    await page.goto(`/login?next=${encodeURIComponent(next)}`);
    await fillLogin(page, student.email, password);
    await expect(page).toHaveURL(baseURL + "/");
    await page.context().clearCookies();
  }
});

test("a deleted account ends at the login page", async ({ browser, baseURL }) => {
  const { student, context, page } = await openAs(browser, baseURL!);
  await admin.auth.admin.deleteUser(student.id);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login\?error=account/);
  await expect(page.getByText("החשבון לא נמצא")).toBeVisible();
  const again = await createStudent();
  await signIn(context.request, again, baseURL!);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "מה לומדים היום?" })).toBeVisible();
  await context.close();
});

for (const route of ["/login", "/register", "/forgot-password"]) {
  test(`${route} fits a small phone without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    expect(errors).toEqual([]);
  });
}
