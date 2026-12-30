import type { Page } from "@playwright/test";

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

/** Two questions of every kind, in the place of those from real examinations. */
const kinds = ["definition", "concept", "example", "comparison", "scenario", "application"];
const bank = kinds.flatMap((skill, kind) =>
  [1, 2].map((place) => ({
    id: `test-${skill}-${place}`,
    source: `של שרת הבדיקות, שאלה ${kind * 2 + place}`,
    key_url: "https://example.com/key.pdf",
    topic: `נושא ${kind * 2 + place}`,
    chapter_id: "rule-of-law",
    lesson_id: `rule-of-law-${place}`,
    skill,
    difficulty: place + 1,
    passage: kind > 3 ? "העירייה סגרה את הכיכר בפני מפגינים." : null,
    prompt: `הסבירו את שלטון החוק, שאלת בדיקה ${skill} ${place}.`,
    criteria: [
      { text: "הצגת המושג", points: 60, kind: "knowledge" },
      { text: "הסבר של המושג", points: 40, kind: "application" },
    ],
    model_answer: "התשובה המלאה של המחוון.",
    explanation: "הסבר קצר: כולם כפופים לחוק.",
  })),
);
test.beforeAll(async () => {
  const { error } = await admin.from("bagrut_questions").upsert(bank);
  if (error) throw error;
});

async function prepare(page: Page, { withHelp = false, marker = "" } = {}) {
  await page.goto("/oral-exam");
  await page.getByText("בחינה קצרה").click();
  if (withHelp) await page.getByText("עם עזרת תשובות").click();
  await page.getByRole("button", { name: "הכנת הבחינה" }).click();
  await expect(page).toHaveURL(/\/oral-exam\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(page.getByRole("timer")).toHaveText("07:00");
  const examId = page.url().split("/").at(-1)!;
  if (marker) await mark(examId, marker);
  return examId;
}

/** Puts a word that the stand-in reacts to into the secret part of an examination. */
async function mark(examId: string, marker: string) {
  const plans = admin.from("examination_plans");
  const { data } = await plans.select("questions").eq("examination_id", examId).single();
  for (const question of data!.questions) question.criteria[0].text += ` ${marker}`;
  await admin
    .from("examination_plans")
    .update({ questions: data!.questions })
    .eq("examination_id", examId);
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
  await expect(examiner(page).first()).toContainText("שלום. הסבירו את שלטון החוק");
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
  await page.getByText("ציון לפי תחום").click();
  for (const name of ["ידע", "הבנה", "דיוק", "שימוש במושגים", "יישום", "שלמות התשובה", "בהירות"]) {
    await expect(page.getByRole("progressbar", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("article")).toHaveCount(6);
  // What to study comes first, with what was missing and the way to the lesson.
  const study = page.getByRole("region", { name: "מה ללמוד עכשיו" });
  await expect(study.getByRole("link", { name: "לשיעור" }).first()).toBeVisible();
  const first = page.getByRole("article").first();
  await first.locator("summary").first().click();
  // The points are those of the answer key, and nothing is taken off for the wording.
  await expect(first).toContainText("60 מתוך 60");
  await expect(first).toContainText("20 מתוך 40");
  await expect(first).toContainText("מתוך בגרות של שרת הבדיקות");
  for (const part of [
    "התשובה שלך",
    "הנקודות לפי המחוון",
    "הערכה",
    "תשובה מלאה לדוגמה",
    "איך לשפר",
  ]) {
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
  expect(questions!.map((question) => question.skill)).toEqual(kinds);
  // Nothing but questions of the bank was asked.
  for (const { prompt } of questions!) {
    expect(bank.map((item) => item.prompt)).toContain(prompt.split("\n").at(-1));
  }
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

test("with help the examiner explains an answer, and the report says so", async ({ page }) => {
  await prepare(page, { withHelp: true });
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(page.getByRole("img", { name: "המיקרופון פתוח" })).toBeVisible();
  await expect(page.getByText("התשובה המלאה של המחוון.")).toHaveCount(0);
  await page.getByRole("button", { name: "הסבר לי את התשובה" }).click();
  await expect(page.getByRole("region", { name: "הסבר התשובה" })).toContainText(
    "התשובה המלאה של המחוון.",
  );
  await expect(examiner(page).filter({ hasText: "הסבר: הסבר קצר" })).toBeVisible();
  await expect(student(page).first()).toBeVisible({ timeout: 20_000 });
  // The next question starts without its answer.
  await expect(page.getByRole("button", { name: "הסבר לי את התשובה" })).toBeVisible();
  await expect(page.getByRole("region", { name: "הסבר התשובה" })).toHaveCount(0);
  await page.getByRole("button", { name: "סיום הבחינה" }).click();
  await page.getByRole("button", { name: "סיום וקבלת ציון" }).click();
  await expect(page.getByRole("heading", { name: "דוח הבחינה" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("article").first()).toContainText("אחרי הסבר");
});

test("the screen and the examiner stay on the same question", async ({ page }) => {
  await prepare(page, { marker: "בוחןעצמאי" });
  const reported = page.waitForResponse(/\/note$/);
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(page.getByText("שאלה 1 מתוך 6")).toBeVisible();
  // The examiner asks something of its own. It is told to report the answer, and then the
  // question that it asks is the one on the screen.
  await expect(examiner(page).filter({ hasText: "תפקידי נשיא המדינה" })).toBeVisible({
    timeout: 20_000,
  });
  const { data } = await (await reported).json();
  await expect(page.getByText("שאלה 2 מתוך 6")).toBeVisible();
  const question = data.state.prompt.split("\n").at(-1);
  await expect(examiner(page).filter({ hasText: question })).toBeVisible();
});

test("an examination opens also when the first request gets stuck", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/oral-exam", async (route) => {
    requests++;
    // The server opened the examination, but its answer never arrived.
    if (requests === 1) await route.fetch();
    else await route.continue();
  });
  await prepare(page);
  expect(requests).toBe(2);
  await page.goto("/oral-exam");
  await expect(page.getByRole("link", { name: /בחינה קצרה/ })).toHaveCount(1);
});

test("goes on after the page was closed in the middle", async ({ page }) => {
  await prepare(page);
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(student(page)).toHaveCount(2, { timeout: 30_000 });
  await page.getByRole("button", { name: "יציאה מהבחינה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "להישאר בבחינה" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("button", { name: "יציאה מהבחינה" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "יציאה" }).click();
  await page.waitForURL(/\/oral-exam$/);
  await page.getByRole("link", { name: /אפשר להמשיך/ }).click();
  await expect(page.getByRole("heading", { name: "ממשיכים מאותו מקום?" })).toBeVisible();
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
  await prepare(page, { marker: "חיבורלאיציב" });
  await page.getByRole("button", { name: "התחלה בקול" }).click();
  await expect(examiner(page).filter({ hasText: "ממשיכים." }).nth(1)).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
});

test("replaces a connection that ends soon, and the student does not notice", async ({ page }) => {
  await prepare(page, { marker: "חיבורמתחלף" });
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

    await type(page, "אפשר לחזור על השאלה?");
    await expect(examiner(page).last()).toContainText("השאלה היא:");
    await type(page, "תשובה חלקית על שלטון החוק");
    await expect(examiner(page).last()).toContainText("תרצו להוסיף משהו לתשובה");
    for (let i = 0; i < 8; i++) {
      if (!(await answerBox(page).isVisible())) break;
      await expect(page.getByText("אפשר לכתוב את התשובה")).toBeVisible();
      await type(page, `שלטון החוק אומר שכולם כפופים לחוק ${i}`);
      await expect(
        student(page)
          .or(page.getByRole("article"))
          .nth(i + 2),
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

test("what is written in the box when the examination ends is handed in", async ({ page }) => {
  const examId = await prepare(page);
  await page.getByRole("button", { name: "בחינה בכתב" }).click();
  await answerBox(page).fill("שלטון החוק אומר שכולם");
  await page.reload();
  await page.getByRole("button", { name: "המשך בכתב" }).click();
  await expect(answerBox(page)).toHaveValue("שלטון החוק אומר שכולם");
  await page.getByRole("button", { name: "סיום הבחינה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /סיום/ }).click();
  await expect(page.getByRole("heading", { name: "דוח הבחינה" })).toBeVisible({ timeout: 20_000 });
  const { data } = await admin
    .from("examination_turns")
    .select("text")
    .eq("examination_id", examId)
    .eq("role", "student");
  expect(data).toEqual([{ text: "שלטון החוק אומר שכולם" }]);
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
    { skill: "definition" },
  ]);
  const connected = await page.request.post(`/api/oral-exam/${examId}/connect`, {
    headers: { Origin: baseURL! },
    data: { attempt: 0 },
  });
  expect(await connected.text()).not.toContain("הצגת המושג");
  // This examination was started without help.
  const help = await page.request.post(`/api/oral-exam/${examId}/help`, {
    headers: { Origin: baseURL! },
    data: { step: 0 },
  });
  expect(help.status()).toBe(403);
  expect((await direct.from("bagrut_questions").select("id")).error).not.toBeNull();
  // Students cannot write their own grade.
  const forged = await direct
    .from("examination_reports")
    .insert({ examination_id: examId, user_id: owner.id, overall_score: 100 });
  expect(forged.error).not.toBeNull();

  const other = await openAs(browser, baseURL!);
  for (const action of ["connect", "note", "answer", "finish", "status", "turns", "help"]) {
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
