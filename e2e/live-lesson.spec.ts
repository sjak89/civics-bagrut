import type { Page } from "@playwright/test";

import { expectFits } from "./layout";
import { card, textFile, upload } from "./materials";
import { writeSpeech } from "./speech";
import { expect, test } from "./student";
import { admin } from "./support";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      `--use-file-for-fake-audio-capture=${writeSpeech()}`,
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});
test.describe.configure({ timeout: 90_000 });

const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";

async function openLesson(page: Page) {
  await upload(page, textFile("חומר.txt", rule));
  await expect(card(page, "חומר.txt")).toContainText("הושלם", { timeout: 30_000 });
  await page.goto("/learn/rule-of-law/rule-of-law-3");
  await expect(page.getByRole("button", { name: "התחלת השיעור" })).toBeVisible({
    timeout: 30_000,
  });
}
const theatre = (page: Page) => page.getByRole("dialog");
const start = (page: Page) => page.getByRole("button", { name: "התחלת השיעור" }).click();
const isScene = (page: Page, kind: string) =>
  expect(theatre(page).locator(`[data-scene="${kind}"]`)).toBeVisible({ timeout: 20_000 });

test("the teacher speaks and shows the whole lesson", async ({ page, student }) => {
  await openLesson(page);
  // The smallest iPhone.
  await page.setViewportSize({ width: 320, height: 568 });
  await expectFits(page);
  await start(page);
  await expect(theatre(page).getByTestId("caption")).toContainText("שלום");
  await isScene(page, "story");
  await expect(theatre(page).getByText("סיפור להמחשה")).toBeVisible();
  await expect(theatre(page).getByRole("status")).toHaveText("המורה מדבר");
  // On a phone that is held sideways the picture gets the whole height.
  await page.setViewportSize({ width: 667, height: 331 });
  await expect
    .poll(async () => (await theatre(page).locator("[data-scene]").boundingBox())?.height)
    .toBe(331);
  await expect(theatre(page).getByRole("button", { name: "שאלה למורה" })).toBeInViewport();
  await page.setViewportSize({ width: 320, height: 568 });
  await isScene(page, "parts");
  await isScene(page, "check");
  // The teacher asks, and explains the answer.
  await theatre(page).locator('[data-scene="check"] li button').first().click();
  await isScene(page, "points");
  await expect(theatre(page).getByText("סצנה שנפסלת")).toHaveCount(0);
  await expect(async () => {
    const option = theatre(page).locator('[data-scene="check"] li button:enabled').first();
    if (await option.isVisible()) await option.click({ timeout: 1000 });
    await expect(theatre(page).getByText("סיימת את השיעור!")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  // The end of the film finishes the lesson, gives its points and leads to the check.
  await expect(theatre(page).getByText("50 נקודות על הסיום")).toBeVisible();
  await expect
    .poll(async () => {
      const { data } = await admin
        .from("learning_progress")
        .select("status")
        .eq("user_id", student.id);
      return data;
    })
    .toEqual([{ status: "completed" }]);
  await theatre(page)
    .getByRole("button", { name: /בדיקת הבנה/ })
    .click();
  await expect(theatre(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "בדיקת הבנה" })).toBeInViewport();
  await expect(page.getByText("צברת 50 מתוך 100 נקודות")).toBeVisible();
});

test("a pause, a typed question and a spoken question", async ({ page, student }) => {
  await openLesson(page);
  await start(page);
  await isScene(page, "story");
  await theatre(page).getByRole("button", { name: "עצירה" }).click();
  await expect(theatre(page).getByRole("button", { name: "המשך השיעור" })).toBeVisible();
  await page.waitForTimeout(1500);
  await isScene(page, "story");

  await theatre(page).getByRole("button", { name: "שאלה למורה" }).click();
  await theatre(page).getByRole("textbox", { name: "השאלה שלך" }).fill("גם שר חייב לציית?");
  await theatre(page).getByRole("button", { name: "שליחת השאלה" }).click();
  await expect(theatre(page).getByTestId("spoken-answer")).toHaveText(
    "תשובה על: גם שר חייב לציית?",
  );

  await theatre(page).getByRole("button", { name: "לשאול בקול" }).click();
  await expect(theatre(page).getByText("המורה מקשיב")).toBeVisible();
  // The X goes back to the film also while the teacher listens.
  await theatre(page).getByRole("button", { name: "חזרה לסרטון" }).click();
  await expect(theatre(page).getByTestId("caption")).toBeVisible();
  await theatre(page).getByRole("button", { name: "שאלה למורה" }).click();
  await theatre(page).getByRole("button", { name: "לשאול בקול" }).click();
  await expect(theatre(page).getByText("המורה מקשיב")).toBeVisible();
  await page.waitForTimeout(1500);
  await theatre(page).getByRole("button", { name: "סיימתי" }).click();
  await expect(theatre(page).getByTestId("spoken-answer")).toHaveText("תשובה לשאלה שנשמעה.");
  await expect(theatre(page).getByText("שאלה שנשמעה", { exact: true })).toBeVisible();

  await theatre(page).getByRole("button", { name: "ממשיכים בשיעור" }).click();
  await isScene(page, "parts");
  await theatre(page).getByRole("button", { name: "יציאה מהשיעור" }).click();
  await expect(theatre(page)).toHaveCount(0);

  // The student can go on from the same scene, and nothing is asked from the AI.
  await page.getByRole("button", { name: "המשך מאיפה שעצרת" }).click();
  await isScene(page, "parts");
  await theatre(page).getByRole("button", { name: "יציאה מהשיעור" }).click();
  // A new start makes a new film.
  await page.getByRole("button", { name: "סרטון חדש" }).click();
  await isScene(page, "story");
  const { data } = await admin.from("lesson_films").select("id").eq("user_id", student.id);
  expect(data!.length).toBeGreaterThan(1);
});

test("a spoken question is answered also when the microphone opens late", async ({ page }) => {
  // As on a phone that first asks for permission.
  await page.addInitScript(() => {
    const open = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (options) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      return open(options);
    };
  });
  // The real voice takes a while, so a scene is being made when the student asks. Anything that
  // the teacher begins to say after that would be taken for the answer.
  const said: string[] = [];
  await page.routeWebSocket(/BidiGenerateContent/, (socket) => {
    const server = socket.connectToServer();
    server.onMessage((message) => void setTimeout(() => socket.send(message), 1200));
    socket.onMessage((message) => {
      if (message.toString().includes("[say]")) said.push(message.toString());
      server.send(message);
    });
  });
  await openLesson(page);
  await start(page);
  await expect(theatre(page).getByTestId("caption")).toContainText("שלום");
  await theatre(page).getByRole("button", { name: "שאלה למורה" }).click();
  await theatre(page).getByRole("button", { name: "לשאול בקול" }).click();
  const before = said.length;
  await expect(theatre(page).getByText("המורה מקשיב")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(said.slice(before)).toEqual([]);
  await theatre(page).getByRole("button", { name: "סיימתי" }).click();
  await expect(theatre(page).getByTestId("spoken-answer")).toHaveText("תשובה לשאלה שנשמעה.");
  await theatre(page).getByRole("button", { name: "חזרה לסרטון" }).click();
  await isScene(page, "story");

  // Going back before the microphone opens: the film goes on, with its next scenes made ahead.
  await theatre(page).getByRole("button", { name: "שאלה למורה" }).click();
  await theatre(page).getByRole("button", { name: "לשאול בקול" }).click();
  await theatre(page).getByRole("button", { name: "חזרה לסרטון" }).click();
  await isScene(page, "parts");
  await expect(theatre(page).getByRole("status")).toHaveText("המורה מדבר");
});

test("a film runs to its end without a tap", async ({ page }) => {
  await page.addInitScript(() => {
    const contexts: AudioContext[] = [];
    Object.assign(window, { contexts });
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        contexts.push(this);
      }
    };
  });
  await openLesson(page);
  await start(page);
  await isScene(page, "story");
  // The device takes the sound away for a moment.
  await page.evaluate(() =>
    (window as unknown as { contexts: AudioContext[] }).contexts.at(-1)!.suspend(),
  );
  await isScene(page, "check");
  await expect(theatre(page).getByText("סיימת את השיעור!")).toBeVisible({ timeout: 60_000 });

  // Another film starts from the beginning, though this one was at its last scene.
  await theatre(page).getByRole("button", { name: "הסבר חדש עם דוגמאות אחרות" }).click();
  await isScene(page, "story");
});

test("a lesson that is left during the summary is finished, and its topic says what is left", async ({
  page,
  student,
}) => {
  // The network is lost for a moment, just when the lesson is saved.
  let lost = 1;
  await page.route("**/api/lessons/*/progress", (route) =>
    lost-- > 0 ? route.abort() : route.continue(),
  );
  await openLesson(page);
  await start(page);
  await isScene(page, "story");
  const status = async () => {
    const rows = await admin.from("learning_progress").select("status").eq("user_id", student.id);
    return rows.data?.[0]?.status;
  };
  const goodbye = theatre(page).getByRole("heading", { name: "סיימנו!" });
  for (let scenes = 0; scenes < 40 && !(await goodbye.isVisible()); scenes++) {
    await theatre(page).getByRole("button", { name: "הקטע הבא" }).click();
    await page.waitForTimeout(100);
  }
  await expect(goodbye).toBeVisible();
  await theatre(page).getByRole("button", { name: "יציאה מהשיעור" }).click();
  await expect(page.getByRole("heading", { name: "סיימת את השיעור!" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "שלטון החוק" }).first().click();
  await page.waitForURL(/\/learn\/rule-of-law$/);
  await expect.poll(status, { timeout: 15_000 }).toBe("completed");
  await expect(page.getByText(/^1 מתוך /)).toBeVisible();
  await expect(page.getByText(/נשארו עוד \d+%|סיימת את כל הפרק/)).toBeVisible();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(1);
});

test("without the voice and without the AI the lesson still runs", async ({ page }) => {
  const failure = { status: 503, json: { error: { code: "voice_off", message: "אין קול." } } };
  await page.route("**/api/voice", (route) => route.fulfill(failure));
  await page.route("**/api/lessons/*/film", (route) => route.fulfill(failure));
  await openLesson(page);
  await start(page);
  await expect(theatre(page).getByText("הקול של המורה לא זמין כרגע")).toBeVisible();
  await theatre(page).getByRole("button", { name: "הקטע הבא" }).click();
  await expect(theatre(page).getByRole("heading", { name: "הסבר של שרת הבדיקות" })).toBeVisible();
  await theatre(page).getByRole("button", { name: "שאלה למורה" }).click();
  await expect(theatre(page).getByRole("button", { name: "לשאול בקול" })).toHaveCount(0);
  await theatre(page).getByRole("textbox", { name: "השאלה שלך" }).fill("מה זה חוק?");
  await theatre(page).getByRole("button", { name: "שליחת השאלה" }).click();
  await expect(theatre(page).getByTestId("spoken-answer")).not.toBeEmpty({ timeout: 20_000 });
});

test("a film about any topic, which is kept for another time", async ({ page }) => {
  await page.goto("/learn");
  const topic = page.getByRole("textbox", { name: "הנושא של הסרטון" });
  await topic.fill("איך עובדת מצלמה");
  await page.getByRole("button", { name: "יצירת סרטון" }).click();
  await isScene(page, "story");
  await expect(theatre(page).getByText("לא מופיע בחומרים שלך")).toBeVisible();
  await isScene(page, "check");
  await theatre(page).getByRole("button", { name: "על כולם" }).click();
  await isScene(page, "points");
  await theatre(page).getByRole("button", { name: "יציאה מהשיעור" }).click();

  // The second time nothing is asked from the AI.
  await page.reload();
  await page.route("**/api/films", (route) => route.abort());
  await page.getByRole("button", { name: "איך עובדת מצלמה" }).click();
  await isScene(page, "story");
  await theatre(page).getByRole("button", { name: "יציאה מהשיעור" }).click();

  // Without a film the student can try again.
  await topic.fill("נושא אחר");
  await page.getByRole("button", { name: "יצירת סרטון" }).click();
  await expect(theatre(page).getByRole("button", { name: "ניסיון נוסף" })).toBeVisible({
    timeout: 20_000,
  });
});
