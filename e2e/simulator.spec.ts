import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { expectFits } from "./layout";
import { card, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin, openAs } from "./support";

const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";
const court = "בית המשפט העליון הוא הערכאה הגבוהה ביותר במערכת המשפט בישראל כולה.";
const phone = { width: 390, height: 844 };

async function addMaterial(page: Page, ...lines: string[]) {
  await upload(page, textFile("חומר.txt", [rule, court, ...lines].join("\n")));
  await expect(card(page, "חומר.txt")).toContainText("הושלם", { timeout: 30_000 });
}

/** Creates an exam with these choices, and returns its id once the page about it opens. */
async function create(page: Page, ...choices: string[]) {
  await page.goto("/simulator");
  await page.getByText("רמה, זמן וחומר").click();
  for (const choice of choices) await page.getByText(choice, { exact: true }).click();
  await page.getByRole("button", { name: "יצירת בחינה" }).click();
  await page.waitForURL(/\/simulator\/[0-9a-f-]{36}$/);
  return page.url().split("/").at(-1)!;
}

async function start(page: Page) {
  await page.getByRole("button", { name: "התחלת הבחינה" }).click({ timeout: 30_000 });
  await page.waitForURL(/\/take$/);
}

async function submit(page: Page) {
  await page.getByRole("banner").getByRole("button", { name: "הגשה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "הגשה" }).click();
}

const saved = (page: Page) => expect(page.getByRole("status").first()).toHaveText("נשמר");
const fitsScreen = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

test("an exam is written, taken, graded and kept", async ({ page, student }) => {
  await addMaterial(page);
  const id = await create(page, "בחינה קצרה", "משולב");
  await start(page);
  await expect(page.getByRole("timer")).toContainText(/^(50:00|49:5\d)$/);

  // The answers must not reach the browser before the exam is handed in.
  const { data: keys } = await admin
    .from("written_exam_keys")
    .select("model_answer, explanation")
    .eq("exam_id", id);
  expect(keys!.length).toBeGreaterThan(5);
  const html = await (await page.request.get(page.url())).text();
  expect(html).toContain("מסיח ראשון");
  expect(html).not.toContain("הסבר: ");
  expect(html).not.toContain("רכיב 1 של התשובה");

  // Five closed questions: the first is right, the second wrong.
  const { data: rows } = await admin
    .from("written_exam_questions")
    .select("id, type, position, part, points, written_exam_keys(correct_index)")
    .eq("exam_id", id)
    .order("position");
  const closed = rows!.filter((row) => row.type === "multiple-choice");
  expect(closed).toHaveLength(5);
  const key = (row: (typeof closed)[number]) =>
    [row.written_exam_keys].flat()[0]!.correct_index as number;
  const goTo = (position: number) =>
    page.getByRole("button", { name: new RegExp(`^שאלה ${position + 1},`) }).click();
  const choose = async (row: (typeof closed)[number], index: number) => {
    await goTo(row.position);
    await page.locator(`[id="${row.id}"] label`).nth(index).click();
  };
  await choose(closed[0], key(closed[0]));
  await choose(closed[1], (key(closed[1]) + 1) % 4);

  const open = rows!.find((row) => row.type === "open")!;
  await goTo(open.position);
  const field = page.locator(`[id="${open.id}"]`).getByRole("textbox");
  await field.fill("תשובה מלאה על שלטון החוק");
  await page.getByRole("button", { name: `סימון שאלה ${open.position + 1} לחזרה` }).click();
  await saved(page);

  await page.reload();
  await expect(
    page.getByRole("button", { name: `שאלה ${open.position + 1}, נענתה, סומנה לחזרה` }),
  ).toBeVisible();
  await goTo(open.position);
  await expect(field).toHaveValue("תשובה מלאה על שלטון החוק");

  await page.getByRole("banner").getByRole("button", { name: "הגשה" }).click();
  await expect(page.getByRole("dialog")).toContainText("חסרות עוד");
  await page.getByRole("dialog").getByRole("button", { name: "הגשה" }).click();

  await expect(page.getByRole("heading", { name: "מה כדאי ללמוד שוב" })).toBeVisible({
    timeout: 30_000,
  });
  const { data: exam } = await admin.from("written_exams").select("*").eq("id", id).single();
  expect(exam).toMatchObject({ user_id: student.id, status: "graded" });
  expect(Number(exam!.grade)).toBe(Math.round(closed[0].points + open.points));
  const result = page.locator(`#q${open.position + 1}`);
  await result.locator("summary").click();
  await expect(result.getByText("תשובה לדוגמה")).toBeVisible();
  await expect(result.getByText("רכיב 1 של התשובה")).toBeVisible();
  await expect(page.locator(`#q${closed[1].position + 1}`)).toContainText("התשובה הנכונה");

  // The room is closed now, and the exam stays in the list.
  await page.goto(`/simulator/${id}/take`);
  await expect(page).toHaveURL(new RegExp(`${id}$`));
  await page.goto("/simulator");
  await expect(page.locator(`a[href="/simulator/${id}"]`)).toContainText(String(exam!.grade));
});

test("the full exam follows the official structure, on a phone", async ({ page }) => {
  await page.setViewportSize(phone);
  await addMaterial(page);
  await page.goto("/simulator");
  await fitsScreen(page);
  await create(page, "נושאים מסוימים", "הגבלת השלטון ושלטון החוק", "קשה");
  await expect(page.getByRole("button", { name: "התחלת הבחינה" })).toBeVisible({
    timeout: 30_000,
  });
  for (const points of ["18 נק׳", "22 נק׳"]) await expect(page.getByText(points)).toBeVisible();
  await fitsScreen(page);
  await start(page);
  await expect(page.getByRole("timer")).toContainText(/^(2:30:00|2:29:5\d)$/);
  await expect(page.getByRole("textbox").first()).toBeVisible();
  await fitsScreen(page);
  await page.getByRole("textbox").first().fill("תשובה חלקית");
  await page.getByRole("button", { name: "לפרק הבא" }).click();
  await expect(page.getByRole("textbox").first()).toHaveValue("");
  await page.getByRole("button", { name: "לפרק הקודם" }).click();
  await expect(page.getByRole("textbox").first()).toHaveValue("תשובה חלקית");
  await submit(page);
  await expect(page.getByText("משוב של שרת הבדיקות.").first()).toBeVisible({ timeout: 30_000 });
  await fitsScreen(page);
});

test("answers survive a lost connection, and the end of the time hands the exam in", async ({
  page,
  context,
}) => {
  await addMaterial(page);
  const id = await create(page, "בחינה קצרה");
  await start(page);
  await saved(page);
  await context.setOffline(true);
  await page.getByRole("textbox").first().fill("תשובה מלאה בלי רשת");
  await expect(page.getByRole("status").first()).toHaveText("אין חיבור");
  await context.setOffline(false);
  await saved(page);
  const texts = async () =>
    (await admin.from("written_exam_answers").select("answer_text").eq("exam_id", id)).data!.map(
      (row) => row.answer_text,
    );
  expect(await texts()).toContain("תשובה מלאה בלי רשת");

  await admin
    .from("written_exams")
    .update({ deadline_at: new Date(Date.now() + 5000).toISOString() })
    .eq("id", id);
  // Slower than usual, so that the message can be seen.
  await page.route("**/submit", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.reload();
  await page.getByRole("textbox").first().fill("תשובה מלאה ברגע האחרון");
  await expect(page.getByRole("dialog")).toContainText("הזמן נגמר", { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "מה כדאי ללמוד שוב" })).toBeVisible({
    timeout: 30_000,
  });
  expect(await texts()).toContain("תשובה מלאה ברגע האחרון");
});

test("the X asks before leaving, and the exam goes on from the same place", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await addMaterial(page);
  const id = await create(page, "בחינה קצרה", "משולב");
  await start(page);
  await page.getByRole("radio").first().check({ force: true });
  await expectFits(page);
  const leave = page.getByRole("button", { name: "יציאה מהבחינה" });
  await leave.click();
  const question = page.getByRole("dialog", { name: "לצאת בלי להגיש?" });
  await expect(question).toContainText("השעון ממשיך לרוץ");
  await question.getByRole("button", { name: "סגירה" }).click();
  await expect(question).toHaveCount(0);
  await expect(page).toHaveURL(/\/take$/);
  await leave.click();
  await question.getByRole("link", { name: "יציאה" }).click();
  await page.waitForURL(/\/simulator$/);
  await page.goto(`/simulator/${id}/take`);
  await expect(page.getByRole("radio").first()).toBeChecked();
});

test("a failure while writing or grading can be tried again", async ({ page }) => {
  const mark = `בחינהנכשלת${randomUUID().slice(0, 8)}`;
  await addMaterial(page, `הכנסת היא הרשות המחוקקת של מדינת ישראל ונקראת כאן ${mark}.`);
  await create(page, "בחינה קצרה", "בלי שעון");
  await page.getByRole("button", { name: "ניסיון חוזר" }).click({ timeout: 30_000 });
  await start(page);
  await expect(page.getByRole("timer")).toHaveCount(0);
  await page.getByRole("textbox").first().fill(`תשובה מלאה ${mark}א`);
  await submit(page);
  await expect(page.getByText("התשובות שלך שמורות")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "ניסיון חוזר" }).click();
  await expect(page.getByRole("heading", { name: "מה כדאי ללמוד שוב" })).toBeVisible({
    timeout: 30_000,
  });
});

test("exams are closed to other students", async ({ page, browser, baseURL }) => {
  await addMaterial(page);
  const id = await create(page, "בחינה קצרה");
  await expect(page.getByRole("button", { name: "התחלת הבחינה" })).toBeVisible({
    timeout: 30_000,
  });
  const other = await openAs(browser, baseURL!);
  await other.page.goto(`/simulator/${id}`);
  await expect(other.page.getByRole("button", { name: "התחלת הבחינה" })).toHaveCount(0);
  for (const action of ["start", "submit", "retry", "status"]) {
    const response = await other.context.request.post(`/api/exams/${id}/${action}`, {
      headers: { Origin: baseURL! },
      data: {},
    });
    expect(response.status(), action).toBe(404);
  }
  const { data } = await admin.from("written_exams").select("status").eq("id", id).single();
  expect(data!.status).toBe("ready");
  await other.context.close();
});

test("without material there is a way to add it, and no exam", async ({ page, baseURL }) => {
  await page.goto("/simulator");
  await expect(page.getByText("צריך קודם חומר לימוד")).toBeVisible();
  const response = await page.request.post("/api/exams", {
    headers: { Origin: baseURL! },
    data: { format: "full", style: "open", difficulty: "varied", chapterIds: [], timing: "none" },
  });
  expect(response.ok()).toBe(false);
});
