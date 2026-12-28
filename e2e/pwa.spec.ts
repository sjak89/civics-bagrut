import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";

import { splashFile, splashScreens } from "../src/config/splash";
import { openAs } from "./support";

// What a phone needs to install the app. The tests run in Chromium: Safari itself, the share menu
// and the real keyboard have to be tried on an iPhone.

test.use({ serviceWorkers: "allow" });

test("the manifest and the icons are complete and open without an account", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    name: "בגרות באזרחות",
    short_name: "בגרות באזרחות",
    lang: "he",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
  });
  for (const icon of manifest.icons) {
    const image = await sharp(await (await request.get(icon.src)).body()).metadata();
    expect(`${image.width}x${image.height}`).toBe(icon.sizes);
  }
});

test("an iPhone gets its icon, its name and a launch image of the exact size", async ({
  page,
  request,
}) => {
  await page.goto("/login");
  const meta = (name: string) => page.locator(`meta[name="${name}"]`);
  await expect(meta("apple-mobile-web-app-capable")).toHaveAttribute("content", "yes");
  await expect(meta("apple-mobile-web-app-title")).toHaveAttribute("content", "בגרות באזרחות");
  await expect(meta("theme-color")).toHaveAttribute("content", "#07070c");
  await expect(meta("viewport")).toHaveAttribute("content", /viewport-fit=cover/);

  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  const icon = await sharp(await (await request.get(touchIcon!)).body()).metadata();
  expect([icon.width, icon.height]).toEqual([180, 180]);

  await expect(page.locator('link[rel="apple-touch-startup-image"]')).toHaveCount(
    splashScreens.length,
  );
  for (const screen of splashScreens) {
    const image = await sharp(await (await request.get(splashFile(screen))).body()).metadata();
    expect([image.width, image.height]).toEqual([
      screen.width * screen.scale,
      screen.height * screen.scale,
    ]);
  }
});

test("Chromium finds nothing that prevents installation", async ({ page }) => {
  await page.goto("/login");
  const session = await page.context().newCDPSession(page);
  const { installabilityErrors } = await session.send("Page.getInstallabilityErrors");
  // Test windows are always private ones, which cannot install.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== "in-incognito")).toEqual([]);
});

test("without a connection a page is replaced by an explanation, and comes back", async ({
  page,
  context,
}) => {
  await page.goto("/login");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
  await context.setOffline(true);
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "אין חיבור לאינטרנט" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await context.setOffline(false);
  await expect(page.getByRole("button", { name: "יצירת חשבון" })).toBeVisible();

  // Nothing of the app itself is kept on the phone.
  const kept = await page.evaluate(async () => {
    const requests = await Promise.all(
      (await caches.keys()).map(async (name) => (await caches.open(name)).keys()),
    );
    return requests.flat().map((request) => new URL(request.url).pathname);
  });
  expect(kept).toEqual(["/offline.html"]);
});

/** A phone that is not signed in. */
async function openPhone(browser: Browser, baseURL: string, name: string) {
  const { defaultBrowserType, ...phone } = devices[name];
  void defaultBrowserType;
  const context = await browser.newContext({ ...phone, baseURL, locale: "he-IL" });
  return { context, page: await context.newPage() };
}
const offerOn = (page: Page) => page.getByRole("complementary", { name: "התקנת האפליקציה" });
const openGuide = (page: Page) =>
  offerOn(page)
    .getByRole("button", { name: /איך מורידים את האפליקציה/ })
    .click();

for (const { device, label, other } of [
  { device: "iPhone 15 Pro", label: "אייפון", other: "אנדרואיד" },
  { device: "Pixel 7", label: "אנדרואיד", other: "אייפון" },
]) {
  test(`${device}: the offer opens the film of this phone, and is gone once installed`, async ({
    browser,
    baseURL,
  }) => {
    const { context, page } = await openPhone(browser, baseURL!, device);
    await page.goto("/login");
    await openGuide(page);
    const guide = page.getByRole("dialog", { name: "האפליקציה במסך הבית" });
    await expect(guide.getByRole("tab", { name: label })).toHaveAttribute("aria-selected", "true");
    const film = guide.locator("video");
    await expect(film).toHaveAccessibleName(`סרטון: הוספה למסך הבית ב${label}`);
    // The film opens without an account.
    const file = await page.request.get((await film.getAttribute("src"))!);
    expect(file.headers()["content-type"]).toBe("video/mp4");
    await guide.getByRole("tab", { name: other }).click();
    await expect(film).toHaveAccessibleName(`סרטון: הוספה למסך הבית ב${other}`);

    await guide.getByRole("button", { name: /כבר הוספתי/ }).click();
    await expect(guide).toBeHidden();
    await page.reload();
    await expect(page.getByRole("button", { name: "כניסה" })).toBeVisible();
    await expect(offerOn(page)).toBeHidden();
    await context.close();
  });
}

test("the offer that was closed stays closed, and a computer never gets it", async ({
  browser,
  baseURL,
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "כניסה" })).toBeVisible();
  await expect(offerOn(page)).toBeHidden();

  const phone = await openPhone(browser, baseURL!, "iPhone 15 Pro");
  await phone.page.goto("/login");
  await offerOn(phone.page).getByRole("button", { name: "סגירה" }).click();
  await expect(offerOn(phone.page)).toBeHidden();
  await phone.page.goto("/register");
  await expect(phone.page.getByRole("button", { name: "יצירת חשבון" })).toBeVisible();
  await expect(offerOn(phone.page)).toBeHidden();
  await phone.context.close();
});

test("Chrome on Android installs with one press, and then stops offering", async ({
  browser,
  baseURL,
}) => {
  const { context, page } = await openPhone(browser, baseURL!, "Pixel 7");
  await page.goto("/login");
  await expect(offerOn(page)).toBeVisible();
  // A test window cannot install, so this stands in for the question of Chrome.
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    window.dispatchEvent(
      Object.assign(event, { prompt: () => Promise.resolve({ outcome: "accepted" }) }),
    );
  });
  await openGuide(page);
  await page.getByRole("button", { name: "התקנה בלחיצה אחת" }).click();
  await page.keyboard.press("Escape");
  await expect(offerOn(page)).toBeHidden();
  await context.close();
});

test("a signed-in phone gets the offer at home only, and the installed app never does", async ({
  browser,
  baseURL,
}) => {
  const { context } = await openAs(browser, baseURL!);
  const storageState = await context.storageState();
  await context.close();
  const { defaultBrowserType, ...iPhone } = devices["iPhone 15 Pro"];
  void defaultBrowserType;
  const phone = await browser.newContext({ ...iPhone, baseURL, storageState, locale: "he-IL" });
  const page = await phone.newPage();
  await page.goto("/");
  await expect(offerOn(page)).toBeVisible();
  // It slides in from below, so its place counts only once it is there.
  await offerOn(page).evaluate((offer) =>
    Promise.all(offer.getAnimations().map((animation) => animation.finished)),
  );
  const offer = (await offerOn(page).boundingBox())!;
  const bar = (await page.getByRole("navigation", { name: "ניווט תחתון" }).boundingBox())!;
  expect(offer.y + offer.height).toBeLessThanOrEqual(bar.y);
  await page.goto("/learn");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(offerOn(page)).toBeHidden();
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "האפליקציה במסך הבית" })).toBeVisible();

  await page.addInitScript(() => {
    localStorage.clear();
    Object.defineProperty(navigator, "standalone", { value: true });
  });
  await page.goto("/settings");
  await expect(page.getByLabel("שם", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "האפליקציה במסך הבית" })).toBeHidden();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(offerOn(page)).toBeHidden();
  await phone.close();
});

test("the tutor's message box stays above the keyboard", async ({ browser, baseURL }) => {
  const { context, page } = await openAs(browser, baseURL!);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/tutor");
  const box = page.getByRole("textbox", { name: "הודעה למורה" });
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  await expect(bar).toBeVisible();
  await box.focus();
  // Like Safari: only the visible part shrinks, and the page is not told.
  const keyboard = 336;
  const show = (height: number) =>
    page.evaluate((height) => {
      Object.defineProperty(visualViewport!, "height", { value: height, configurable: true });
      visualViewport!.dispatchEvent(new Event("resize"));
    }, height);
  await show(852 - keyboard);
  await expect(bar).toBeHidden();
  const place = (await box.boundingBox())!;
  expect(place.y + place.height).toBeLessThan(852 - keyboard);
  expect(place.y).toBeGreaterThan(200);
  await show(852);
  await expect(bar).toBeVisible();
  await context.close();
});

test("the server refuses other sites, and hides what it runs on", async ({ request }) => {
  const { headers, status } = await request
    .get("/login")
    .then((response) => ({ headers: response.headers(), status: response.status() }));
  expect(status).toBe(200);
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["permissions-policy"]).toContain("microphone=(self)");
  expect(headers["x-powered-by"]).toBeUndefined();
  expect((await request.get("/api/jobs/run")).status()).toBe(401);
  const daily = await request.get("/api/jobs/run", {
    headers: { Authorization: "Bearer e2e-jobs-secret" },
  });
  expect(daily.status()).toBe(202);
});

test("an app that stayed open loads a new version when the student returns to it", async ({
  page,
}) => {
  const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  let version = "local";
  await page.route("**/api/version", (route) => route.fulfill({ json: { version } }));
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => Object.assign(window, { isOldCopy: true }));
  const isOldCopy = () => page.evaluate(() => "isOldCopy" in window);

  const asked = page.waitForResponse("**/api/version");
  await comeBack();
  await asked;
  expect(await isOldCopy()).toBe(true);

  // Words that were typed and not sent are not lost.
  version = "newer";
  await page.getByLabel("מייל").fill("noa@example.com");
  await comeBack();
  await page.waitForTimeout(500);
  expect(await isOldCopy()).toBe(true);

  await page.getByLabel("מייל").fill("");
  await comeBack();
  await expect.poll(isOldCopy).toBe(false);
});
