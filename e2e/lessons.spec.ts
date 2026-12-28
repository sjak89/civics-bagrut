import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { card, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin, directClient, openAs } from "./support";

const LESSON = "/learn/rule-of-law/rule-of-law-3";
const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";
const court = "בית המשפט העליון הוא הערכאה הגבוהה ביותר במערכת המשפט בישראל כולה.";

async function addMaterial(page: Page, name: string, ...lines: string[]) {
  await upload(page, textFile(name, lines.join("\n")));
  await expect(card(page, name)).toContainText("הושלם", { timeout: 30_000 });
}

async function openLesson(page: Page) {
  await page.goto(LESSON);
  await openText(page);
}

/** The written lesson waits in a closed box, and every part of it in another one. */
async function openText(page: Page) {
  await expect(page.getByRole("heading", { name: "השיעור בכתב" })).toBeVisible({
    timeout: 30_000,
  });
  await page.locator("#lesson-text").evaluate((box: HTMLDetailsElement) => {
    box.open = true;
    box.querySelectorAll<HTMLDetailsElement>(":scope details:has(> section)").forEach((part) => {
      part.open = true;
    });
  });
}

test("material turns into a lesson with all of its parts and sources", async ({ page }) => {
  await addMaterial(page, "חומר.txt", rule, court);
  await page.goto("/learn/rule-of-law");
  await expect(page.getByText("מושג אחד מהחומרים שלך")).toBeVisible();
  await expect(page.getByText("יש חומר", { exact: true })).toHaveCount(1);
  // Topics without material are out of the way, but not lost.
  await expect(page.getByText("אין עדיין חומר על הנושא")).toHaveCount(0);
  await expect(page.getByText(/נושאים בלי חומר עדיין/)).toBeVisible();
  await page.getByRole("link", { name: "עקרון שלטון החוק" }).click();

  const parts = [
    "הסבר מלא",
    "בפשטות",
    "הגדרות",
    "דוגמאות מהחיים",
    "הבחנות חשובות",
    "קשרים למושגים אחרים",
    "טעויות נפוצות",
    "שאלות בסגנון הבגרות",
    "לזכור לבחינה",
    "מה חסר בחומרים שלך",
  ];
  await expect(page.getByRole("button", { name: "התחלת השיעור" })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("heading", { level: 2, name: "בדיקת הבנה" })).toBeVisible();
  // The text is out of the way until the student asks for it, one part at a time.
  await expect(page.getByRole("heading", { name: parts[0] })).toBeHidden();
  await page.getByRole("heading", { name: "השיעור בכתב" }).click();
  for (const name of parts) {
    await expect(page.getByRole("heading", { level: 3, name })).toBeVisible();
  }
  await expect(page.getByText(court).first()).toBeHidden();
  await page.getByRole("heading", { level: 3, name: parts[0] }).click();
  await expect(page.getByText(court).first()).toBeVisible();
  // What the AI added is told apart from what the file says, and the file opens at the source.
  await expect(page.getByText("נכתב על ידי ה־AI").first()).toBeVisible();
  await page
    .locator("[data-block]", { hasText: court })
    .getByRole("link", { name: /חלק 1/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "הטקסט שנקרא" })).toBeVisible();
  await expect(page.getByText(court)).toBeVisible();
});

test("a topic without material says so, and is not written", async ({ page, student }) => {
  await page.goto("/learn/human-rights/human-rights-1");
  await expect(page.getByText("אין עדיין חומר על הנושא הזה")).toBeVisible();
  const { data } = await admin.from("lesson_contents").select("*").eq("user_id", student.id);
  expect(data).toEqual([]);
});

test("marks, highlights, questions and the check are saved", async ({ page, student }) => {
  await addMaterial(page, "חומר.txt", rule, court);
  await openLesson(page);
  const block = page.locator("[data-block]", { hasText: court }).first();

  await block.getByRole("button", { name: "סימנייה" }).click();
  await expect(block.getByRole("button", { name: "סימנייה" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Select the first words, as a student does with the mouse or a finger.
  await block.locator("[data-text]").evaluate((element) => {
    const range = document.createRange();
    range.setStart(element.firstChild!, 0);
    range.setEnd(element.firstChild!, 14);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
  });
  await page
    .getByRole("toolbar", { name: "הטקסט שנבחר" })
    .getByRole("button", { name: "הדגשה" })
    .click();
  await expect(block.locator("mark")).toHaveText(court.slice(0, 14).trim());

  await block.getByRole("button", { name: /שאלה ל־AI/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "הסבר פשוט יותר" }).click();
  await expect(dialog.getByRole("link", { name: /חלק 1/ })).toBeVisible();
  await dialog.getByRole("textbox", { name: "שאלה משלך" }).fill("למה זה חשוב?");
  await dialog.getByRole("button", { name: "שליחת השאלה" }).click();
  await expect(dialog.getByText("תשובה לשאלה.")).toBeVisible();
  await expect(dialog.getByText("מהידע של ה־AI, לא מהחומרים שלך")).toBeVisible();
  await page.keyboard.press("Escape");

  const check = page.getByRole("region", { name: "בדיקת הבנה" });
  await expect(page.getByText("עוד לא סיימת את השיעור")).toBeVisible();
  await check
    .getByRole("group", { name: /שאלה ראשונה/ })
    .getByRole("button", { name: "נכון", exact: true })
    .click();
  await expect(check.getByText("נכון!")).toBeVisible();
  await check.getByRole("button", { name: "לשאלה הבאה" }).click();
  await check
    .getByRole("group", { name: /שאלה שנייה/ })
    .getByRole("button", { name: "שגוי", exact: true })
    .click();
  await expect(check.getByText("לא בדיוק.")).toBeVisible();
  const graded = page.waitForResponse("**/check");
  const saved = page.waitForResponse("**/progress");
  await check.getByRole("button", { name: "לתוצאה" }).click();
  await expect(check.getByText("1 מתוך 2 תשובות נכונות")).toBeVisible();
  expect((await (await graded).json()).data).toEqual({ score: 50 });

  // Answering the check finishes the lesson: 50 points, and half of the other 50.
  await saved;
  await expect(page.getByText("סיימת את השיעור!")).toBeVisible();
  await expect(page.getByText("צברת 75 מתוך 100 נקודות")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: /^75 נקודות/ })).toBeVisible();

  // Everything is still there after a new visit.
  await page.reload();
  await expect(page.getByText("סיימת את השיעור!")).toBeVisible();
  await openText(page);
  await expect(block.locator("mark")).toBeVisible();
  await expect(block.getByRole("button", { name: /שאלה ל־AI/ })).toContainText("2");
  await expect(page.getByText("התוצאה הטובה ביותר שלך: 50")).toBeVisible();
  const { data } = await admin
    .from("learning_progress")
    .select("status, check_score")
    .eq("user_id", student.id);
  expect(data).toEqual([{ status: "completed", check_score: 50 }]);

  await page.goto("/learn/saved");
  await expect(page.getByRole("listitem").filter({ hasText: court.slice(0, 14) })).toHaveCount(2);
  await page.getByRole("link", { name: /^הדגשה/ }).click();
  await expect(block).toBeInViewport();
  await block.getByRole("button", { name: /הסרת ההדגשה/ }).click();
  await expect(block.locator("mark")).toHaveCount(0);
});

test("the lesson continues from the last position", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await addMaterial(page, "חומר.txt", rule, court);
  await openLesson(page);
  await expect(page.getByRole("button", { name: /להמשיך לקרוא/ })).toBeHidden();
  await page.waitForLoadState("networkidle");
  const saved = page.waitForResponse("**/position");
  await page
    .getByRole("heading", { name: "טעויות נפוצות" })
    .evaluate((element) => element.scrollIntoView({ block: "start" }));
  expect((await saved).status()).toBe(200);

  await page.goto("/");
  await page.getByRole("link", { name: "המשך השיעור" }).click();
  await page.getByRole("button", { name: /להמשיך לקרוא מהמקום שבו עצרת/ }).click();
  await expect(page.getByText("תיקון לדוגמה.")).toBeInViewport();
});

test("new material updates a lesson that was written, and adds new topics", async ({ page }) => {
  await addMaterial(page, "ראשון.txt", rule);
  await openLesson(page);
  await expect(page.getByText(court)).toHaveCount(0);

  await addMaterial(page, "שני.txt", court);
  await addMaterial(
    page,
    "שלישי.txt",
    "# נושא חדש",
    "זהו נושא שלא מופיע ברשימת הנושאים של הבגרות, והוא מתואר רק בקובץ הזה.",
  );
  await expect(async () => {
    await page.goto(LESSON);
    await expect(page.locator("#lesson-text")).toContainText(court, { timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByText("מבוסס על 2 קבצים שלך")).toBeVisible();

  await page.goto("/learn");
  await page.getByRole("link", { name: /פרק חדש מהקובץ/ }).click();
  await expect(page.getByRole("link", { name: "שיעור חדש מהקובץ" })).toBeVisible();

  // When the file goes, so does the topic that only it had.
  await page.goto("/materials");
  await page.getByRole("button", { name: "מחיקת שלישי.txt" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "מחיקת הקובץ" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(card(page, "שלישי.txt")).toBeHidden();
  await page.goto("/learn");
  await expect(page.getByRole("link", { name: /שלטון החוק/ }).first()).toBeVisible();
  await expect(page.getByText("פרק חדש מהקובץ")).toHaveCount(0);
});

test("a failed lesson says why, and continues after another try", async ({ page }) => {
  await addMaterial(page, "חומר.txt", `${rule} שיעורנכשל${randomUUID()}`);
  await page.goto(LESSON);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Gemini", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "ניסיון חוזר" }).click();
  await expect(page.getByRole("button", { name: "התחלת השיעור" })).toBeVisible({
    timeout: 30_000,
  });
});

test("another student cannot read, write, mark or ask", async ({ page, browser, baseURL }) => {
  await addMaterial(page, "חומר.txt", rule);
  await openLesson(page);
  const other = await openAs(browser, baseURL!, "דן");
  await other.page.goto(LESSON);
  await expect(other.page.getByText("אין עדיין חומר על הנושא הזה")).toBeVisible();

  const options = { headers: { Origin: baseURL! } };
  const post = (path: string, data: object) =>
    other.context.request.post(`/api/lessons/rule-of-law-3/${path}`, { ...options, data });
  expect((await post("write", {})).status()).toBe(409);
  expect((await post("check", { answers: [0, 0] })).status()).toBe(404);
  const blockId = await page.locator("[data-block]").first().getAttribute("data-block");
  expect((await post("ask", { blockId, kind: "simpler" })).status()).toBe(409);
  expect((await post("marks", { kind: "bookmark", blockId: "BAD ID", text: "א" })).status()).toBe(
    400,
  );
  const direct = await directClient(other.student.email);
  for (const table of ["lesson_contents", "lesson_concepts", "lesson_questions"] as const) {
    expect((await direct.from(table).select("*")).data).toEqual([]);
  }
  await other.context.close();
});

test("a lesson can be marked as finished by hand, and back", async ({ page, student }) => {
  await addMaterial(page, "חומר.txt", rule);
  await openLesson(page);
  const status = async () =>
    (await admin.from("learning_progress").select("status").eq("user_id", student.id)).data;
  const points = (count: number) =>
    expect(
      page.getByRole("banner").getByRole("link", { name: new RegExp(`^${count} נקודות`) }),
    ).toBeVisible();
  await points(0);
  // The points at the top do not wait for the server.
  let send = () => {};
  const held = new Promise<void>((resolve) => (send = resolve));
  await page.route("**/progress", async (route) => {
    await held;
    await route.continue();
  });
  let saved = page.waitForResponse("**/progress");
  await page.getByRole("button", { name: "סימון כהושלם" }).click();
  await points(50);
  send();
  await expect(page.getByText("סיימת את השיעור!")).toBeVisible();
  await saved;
  expect(await status()).toEqual([{ status: "completed" }]);
  saved = page.waitForResponse("**/progress");
  await page.getByRole("button", { name: "ביטול הסיום" }).click();
  await saved;
  await expect(page.getByText("עוד לא סיימת את השיעור")).toBeVisible();
  expect(await status()).toEqual([{ status: "in_progress" }]);

  // A finish that was not saved is not shown as one.
  await page.route("**/progress", (route) =>
    route.fulfill({ status: 503, json: { error: { code: "down", message: "אין חיבור." } } }),
  );
  await page.getByRole("button", { name: "סימון כהושלם" }).click();
  await expect(page.getByText("הסיום לא נשמר. אין חיבור.")).toBeVisible();
  await expect(page.getByText("עוד לא סיימת את השיעור")).toBeVisible();
  await points(0);
});

test("the next lesson leads to its own parts, not to those of the one before", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await addMaterial(page, "חומר.txt", rule);
  await addMaterial(
    page,
    "שלישי.txt",
    "# נושא חדש",
    "זהו נושא שלא מופיע ברשימת הנושאים של הבגרות, והוא מתואר רק בקובץ הזה.",
  );
  await openLesson(page);
  await page.getByRole("link", { name: /השיעור הבא/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "שיעור חדש מהקובץ" })).toBeVisible();
  // By role, because the page before stays in the document, hidden.
  await expect(page.getByRole("heading", { name: "עוד לא סיימת את השיעור" })).toBeVisible({
    timeout: 30_000,
  });
  const question = page.getByRole("group", { name: /שאלה ראשונה/ });
  await expect(question).not.toBeInViewport({ ratio: 0.9 });
  await page.getByRole("button", { name: /בדיקת הבנה/ }).click();
  await expect(question).toBeInViewport({ ratio: 0.9 });
});
