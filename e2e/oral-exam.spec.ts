import type { Page } from "@playwright/test";

import { card, textFile, upload } from "./materials";
import { writeSpeech } from "./speech";
import { expect, test } from "./student";
import { admin, directClient, openAs } from "./support";

/*
 * The voice tests use Chromium's microphone, the app's own audio code and a WebSocket server that
 * speaks the protocol of the Gemini Live API. Only the understanding of speech is made up.
 */
test.use({
  permissions: ["microphone"],
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      "--use-fake-device-for-media-stream",
      // Without this the headless browser has no microphone at all.
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${writeSpeech()}`,
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});
test.describe.configure({ timeout: 120_000 });

const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";

async function prepare(page: Page, text = rule) {
  await upload(page, textFile("חומר.txt", text));
  await expect(card(page, "חומר.txt")).toContainText("הושלם", { timeout: 30_000 });
  await page.goto("/oral-exam");
  await page.getByText("בחינה קצרה").click();
  await page.getByRole("button", { name: "הכנת הבחינה" }).click();
  await expect(page).toHaveURL(/\/oral-exam\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(page.getByRole("timer")).toHaveText("07:00");
  return page.url().split("/").at(-1)!;
}

const log = (page: Page) => page.getByRole("log");
const student = (page: Page) => log(page).locator('[data-role="student"]');
const examiner = (page: Page) => log(page).locator('[data-role="examiner"]');
const answerBox = (page: Page) => page.getByRole("textbox", { name: "התשובה שלך" });

async function type(page: Page, text: string) {
  await answerBox(page).fill(text);
  await page.getByRole("button", { name: "שליחת התשובה" }).click();
}

test("a whole spoken examination, from the welcome to the report", async ({ page }) => {
  const examId = await prepare(page);
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(examiner(page).first()).toContainText("שלום. נתחיל בשאלת פתיחה");
  await expect(page.getByRole("img", { name: "המיקרופון פתוח" })).toBeVisible();
  await expect(student(page).first()).toContainText("זאת תשובה קולית מספר 1", { timeout: 15_000 });
  // The second answer is only partly right, so the examiner asks for more about it.
  await expect(log(page)).toContainText("תוכלו להרחיב?", { timeout: 20_000 });
  await expect(page.getByRole("timer")).not.toHaveText("07:00");
  await expect(log(page)).not.toContainText(/no speech|No further/);

  // The examiner ends the examination by itself, after six questions.
  await expect(page.getByRole("heading", { name: "דוח הבחינה" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("img", { name: /ציון הבחינה: \d+%/ })).toBeVisible();
  await expect(page.getByText("זה לא ציון רשמי של משרד החינוך")).toBeVisible();
  for (const name of ["ידע", "הבנה", "דיוק", "שימוש במושגים", "יישום", "שלמות התשובה", "בהירות"]) {
    await expect(page.getByRole("progressbar", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("article")).toHaveCount(6);
  const first = page.getByRole("article").first();
  for (const part of ["התשובה שלך", "הערכה", "מה היה חסר", "תשובה מלאה לדוגמה", "איך לשפר"]) {
    await expect(first.getByRole("heading", { name: part })).toBeVisible();
  }
  await first.getByText("התמלול המלא").click();
  await expect(first.getByRole("listitem").filter({ hasText: "הבוחן:" }).first()).toBeVisible();

  // Everything that was said is attached to the question it was said about.
  const { data: questions } = await admin
    .from("examination_questions")
    .select("position, skill, prompt, turns:examination_turns(role, text)")
    .eq("examination_id", examId)
    .order("position")
    .order("number", { referencedTable: "examination_turns" });
  expect(questions!.map((question) => question.skill)).toEqual([
    "intro",
    "definition",
    "concept",
    "example",
    "comparison",
    "scenario",
    "application",
  ]);
  for (const question of questions!) {
    const said = question.turns.map((turn) => turn.role);
    expect(said).toContain("student");
    expect(question.turns.find((turn) => turn.role === "examiner")!.text).toContain(
      question.prompt.split("\n")[0],
    );
  }

  await page.goto("/oral-exam");
  await expect(page.getByRole("link", { name: /בחינה קצרה.*ציון \d+/ })).toBeVisible();
});

test("goes on after the page was closed in the middle", async ({ page }) => {
  await prepare(page);
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(student(page)).toHaveCount(2, { timeout: 30_000 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "ממשיכים מאותו מקום?" })).toBeVisible();
  await expect(student(page).first()).toContainText("מספר 1");
  await page.getByRole("button", { name: "המשך בקול" }).click();
  await expect(examiner(page).filter({ hasText: "ממשיכים." })).toBeVisible();
  await page.getByRole("button", { name: "סיום הבחינה" }).click();
  await page.getByRole("button", { name: "סיום וקבלת ציון" }).click();
  await expect(page.getByRole("heading", { name: "דוח הבחינה" })).toBeVisible({ timeout: 20_000 });
});

test("connects again by itself when the connection breaks", async ({ page }) => {
  await prepare(page, `# חיבורלאיציב\n${rule}`);
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(examiner(page).filter({ hasText: "ממשיכים." }).nth(1)).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("replaces a connection that ends soon, and the student does not notice", async ({ page }) => {
  await prepare(page, `# חיבורמתחלף\n${rule}`);
  let connections = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/connect")) connections++;
  });
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(student(page)).toHaveCount(5, { timeout: 60_000 });
  expect(connections).toBeGreaterThan(2);
  // Every question is asked once, and nobody says that there was a break.
  await expect(log(page)).not.toContainText("ממשיכים.");
  const said = await examiner(page).allTextContents();
  expect(new Set(said).size).toBe(said.length);
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("without a connection the student chooses how to go on, and nothing is lost", async ({
  page,
}) => {
  await prepare(page);
  await page.route("**/connect", (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: "voice_off", message: "המכסה החינמית של השיחה הקולית מלאה כרגע." } },
    }),
  );
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(page.getByText("המכסה החינמית של השיחה הקולית מלאה כרגע.")).toBeVisible();
  await page.getByRole("button", { name: "בחינה בכתב" }).click();
  await expect(examiner(page).first()).toContainText("שלום וברוכים הבאים");
});

test.describe("without permission for the microphone", () => {
  test.use({ permissions: [] });
  test("explains it, and the whole examination works in writing", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("no", "NotAllowedError"));
    });
    await prepare(page);
    await page.getByRole("button", { name: "התחלה בקול" }).click();
    await expect(page.getByText("אין הרשאה למיקרופון")).toBeVisible();
    await page.getByRole("button", { name: "בחינה בכתב" }).click();

    await type(page, "שלטון החוק, כי הוא שומר על כולם.");
    await expect(examiner(page)).toHaveCount(2);
    await type(page, "אפשר לחזור על השאלה?");
    await expect(examiner(page).last()).toContainText("השאלה היא:");
    await type(page, "תשובה חלקית על שלטון החוק");
    await expect(examiner(page).last()).toContainText("תוכלו להרחיב על זה?");
    for (let i = 0; i < 8; i++) {
      if (!(await answerBox(page).isVisible())) break;
      await expect(page.getByText("אפשר לכתוב את התשובה")).toBeVisible();
      await type(page, `שלטון החוק אומר שכולם כפופים לחוק ${i}`);
      await expect(
        student(page)
          .or(page.getByRole("article"))
          .nth(i + 3),
      ).toBeVisible();
      await expect(
        page
          .getByText("אפשר לכתוב את התשובה")
          .or(page.getByText("בודקים את התשובות"))
          .or(page.getByRole("heading", { name: "דוח הבחינה" })),
      ).toBeVisible();
    }
    await expect(page.getByRole("heading", { name: "דוח הבחינה" })).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByRole("article")).toHaveCount(6);
  });
});

test("an examination without answers gets no grade, and can be deleted", async ({ page }) => {
  await prepare(page);
  await page.getByRole("button", { name: "בחינה בכתב" }).click();
  await page.getByRole("button", { name: "סיום הבחינה" }).click();
  await page.getByRole("button", { name: "סיום וקבלת ציון" }).click();
  await expect(page.getByText("הבחינה לא הושלמה")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "מחיקת הבחינה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "מחיקה" }).click();
  await expect(page).toHaveURL(/\/oral-exam$/);
  await expect(page.getByText("הבחינות שלך יופיעו כאן")).toBeVisible();
});

test("keeps the questions secret, and an examination private", async ({
  page,
  student: owner,
  browser,
  baseURL,
}) => {
  const examId = await prepare(page);
  const direct = await directClient(owner.email);
  // Neither the prepared questions nor their answers can be read before the end.
  expect((await direct.from("examination_plans").select("*")).error).not.toBeNull();
  expect((await direct.from("examination_questions").select("skill")).data).toEqual([
    { skill: "intro" },
  ]);
  const connected = await page.request.post(`/api/oral-exam/${examId}/connect`, {
    headers: { Origin: baseURL! },
    data: { attempt: 0 },
  });
  expect(await connected.text()).not.toContain("הצגת המושג");
  // Students cannot write their own grade.
  const forged = await direct
    .from("examination_reports")
    .insert({ examination_id: examId, user_id: owner.id, overall_score: 100 });
  expect(forged.error).not.toBeNull();

  const other = await openAs(browser, baseURL!);
  for (const action of ["connect", "note", "answer", "finish", "status", "turns"]) {
    const response = await other.context.request.post(`/api/oral-exam/${examId}/${action}`, {
      headers: { Origin: baseURL! },
      data: {
        attempt: 0,
        step: 0,
        coverage: "full",
        elapsedSeconds: 0,
        turns: [],
        text: "x",
        key: "k",
      },
    });
    expect(response.status(), action).toBe(404);
  }
  await other.page.goto(`/oral-exam/${examId}`);
  await expect(other.page.getByText("העמוד לא נמצא")).toBeVisible();
  await other.context.close();
});
