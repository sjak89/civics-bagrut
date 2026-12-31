import { openBoxes } from "./layout";
import { expect, test } from "./student";
import { admin } from "./support";

const desktop = { width: 1440, height: 900 };
const phone = { width: 393, height: 852 };

test("sidebar sits on the right and reaches all ten pages", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.goto("/");
  const sidebar = page.getByRole("complementary");
  const box = (await sidebar.boundingBox())!;
  expect(box.x + box.width).toBeCloseTo(desktop.width, 0);

  const pages = [
    "מרכז הלמידה",
    "פיד",
    "תרגול",
    "המורה האישי",
    "חומרי לימוד",
    "בחינה בעל פה",
    "סימולטור בגרות",
    "ההתקדמות שלי",
    "הגדרות",
  ];
  for (const name of pages) {
    await sidebar.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(sidebar.getByRole("link", { name, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("everything that opens has an X in the same corner, also after scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 400 });
  await page.goto("/");
  for (const name of [/^התראות/, "תפריט פרופיל", "עוד"]) {
    await page.getByRole("button", { name }).click();
    const opened = page.getByRole("dialog");
    const close = opened.getByRole("button", { name: "סגירה" });
    await opened.evaluate((element) => {
      (element.querySelector("[data-scroller]") ?? element).scrollTop = 500;
    });
    await expect(async () => {
      const [box, corner] = [(await close.boundingBox())!, (await opened.boundingBox())!];
      expect(box.width).toBeGreaterThanOrEqual(43.5);
      expect(box.height).toBeGreaterThanOrEqual(43.5);
      expect(box.x - corner.x).toBeLessThan(16);
      expect(box.y - corner.y).toBeLessThan(16);
    }).toPass();
    await close.click();
    await expect(opened).toHaveCount(0);
  }
});

test("bottom bar and its menu reach the other pages on a phone", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  await expect(page.getByRole("complementary")).toBeHidden();
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  await bar.getByRole("link", { name: "למידה" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "מרכז הלמידה" })).toBeVisible();
  await bar.getByRole("link", { name: "בעל פה" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "בחינה בעל פה" })).toBeVisible();
  await bar.getByRole("link", { name: "פיד" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "פיד" })).toBeAttached();
  for (const name of ["המורה האישי", "סימולטור בגרות", "חומרי לימוד", "ההתקדמות שלי", "הגדרות"]) {
    await bar.getByRole("button", { name: "עוד" }).click();
    await page.getByRole("dialog").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});

test("settings persist and feed the header and countdown", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.goto("/settings");
  await page.getByLabel("שם", { exact: true }).fill("נועה כהן");
  const date = new Date(Date.now() + 40 * 86_400_000).toISOString().slice(0, 10);
  await page.getByLabel("תאריך הבגרות").fill(date);
  await page.getByRole("switch", { name: "טקסט גדול" }).click();
  await expect(page.getByRole("main").getByText("נשמר", { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("banner").getByText("נועה כהן")).toBeVisible();
  await expect(page.getByText(/(39|40|41) ימים לבגרות/)).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
});

test("a new student starts from zero and sees what to do", async ({ page }) => {
  await page.goto("/");
  await openBoxes(page);
  await expect(page.getByText("עוד 51 שיעורים להשלמת החומר")).toBeVisible();
  await expect(page.getByText("אין עדיין")).toBeVisible();
  await expect(page.getByText("אחרי כמה תרגולים יופיעו כאן")).toBeVisible();
  await page.goto("/statistics");
  await openBoxes(page);
  await expect(page.getByText("עוד אין ציונים")).toBeVisible();
});

test("completing a lesson is saved and moves the plan forward", async ({ page }) => {
  await page.goto("/learn/independence");
  const lesson = page.getByRole("checkbox", { name: "השלמת השיעור הרקע ההיסטורי" });
  await lesson.click();
  await expect(lesson).toBeChecked();
  await expect(page.getByText("1 מתוך 4 שיעורים")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("החלטה 181 של האו״ם", { exact: true }).first()).toBeVisible();
  await page.goto("/learn/independence");
  await expect(lesson).toBeChecked();
  await lesson.click();
  await expect(lesson).not.toBeChecked();
});

test("study time is counted while a study page is in use", async ({ page, student }) => {
  await page.clock.install();
  await page.goto("/learn");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle"); // The timer starts once React runs.
  const beat = page.waitForResponse("**/api/study-time");
  await page.clock.runFor(31_000);
  expect((await beat).status()).toBe(200);
  const { data } = await admin
    .from("study_statistics")
    .select("study_seconds")
    .eq("user_id", student.id);
  expect(data).toEqual([{ study_seconds: 30 }]);
});

test("a finger slides the glass drop along the bottom bar", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  const middle = async (name: string) => {
    const item = bar.getByRole(name === "עוד" ? "button" : "link", { name });
    const box = (await item.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const slide = async (from: string, to: string) => {
    const [start, end] = [await middle(from), await middle(to)];
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    // The drop comes to rest under the finger, so the item does not depend on the speed.
    await page.waitForTimeout(400);
    await page.mouse.up();
  };
  // Not by its role: an open sheet hides the bar from it.
  const place = () =>
    page
      .locator('nav[aria-label="ניווט תחתון"][style*="--lift"]')
      .evaluate((bar: HTMLElement) => Number(bar.style.getPropertyValue("--place")));

  // The drop is drawn once the page can be used.
  await expect.poll(place).toBe(0);
  await slide("בית", "תרגול");
  await page.waitForURL("/practice");
  await expect(bar.getByRole("link", { name: "תרגול" })).toHaveAttribute("aria-current", "page");
  await expect.poll(place).toBe(2);

  // Back to where it was: nothing opens.
  const [practice, learn] = [await middle("תרגול"), await middle("למידה")];
  await page.mouse.move(practice.x, practice.y);
  await page.mouse.down();
  await page.mouse.move(learn.x, learn.y, { steps: 6 });
  await page.mouse.move(practice.x, practice.y, { steps: 6 });
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect.poll(place).toBe(2);
  await expect(page).toHaveURL("/practice");

  // A tap right after a slide still works.
  await bar.getByRole("link", { name: "למידה" }).click();
  await page.waitForURL("/learn");
  await expect.poll(place).toBe(1);

  // "עוד" opens its sheet, and the drop goes back when the sheet closes.
  await slide("למידה", "עוד");
  const sheet = page.getByRole("dialog", { name: "עוד באפליקציה" });
  await expect(sheet).toBeVisible();
  await expect.poll(place).toBe(5);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect.poll(place).toBe(1);
  await expect(page).toHaveURL("/learn");
});

test("the sheet of the bottom bar is pulled down to close", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto("/");
  // The bar has its drop once the page can be used.
  await expect(page.locator('nav[style*="--lift"]')).toBeVisible();
  const more = page.getByRole("button", { name: "עוד", exact: true });
  const sheet = page.getByRole("dialog", { name: "עוד באפליקציה" });
  const isOpen = async () => {
    await expect(sheet).toBeVisible();
    await sheet.evaluate((element) =>
      Promise.all(element.getAnimations().map((animation) => animation.finished)),
    );
  };
  await more.click();
  await isOpen();
  const top = (await sheet.boundingBox())!.y;
  const pull = async (distance: number) => {
    await page.mouse.move(196, top + 30);
    await page.mouse.down();
    await page.mouse.move(196, top + 30 + distance, { steps: 8 });
    // A finger that stops first does not throw it.
    await page.waitForTimeout(150);
  };

  await pull(80);
  expect((await sheet.boundingBox())!.y).toBeCloseTo(top + 80, 0);
  await page.mouse.up();
  await expect.poll(async () => (await sheet.boundingBox())!.y).toBeCloseTo(top, 0);

  await pull(320);
  await page.mouse.up();
  await expect(sheet).toBeHidden();

  // It opens again in its full height.
  await more.click();
  await isOpen();
  expect((await sheet.boundingBox())!.y).toBeCloseTo(top, 0);
  await sheet.getByRole("link", { name: "הגדרות" }).click();
  await page.waitForURL("/settings");
});
