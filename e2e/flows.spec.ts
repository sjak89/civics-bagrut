import { expect, test } from "./student";
import { admin } from "./support";

const desktop = { width: 1440, height: 900 };
const phone = { width: 393, height: 852 };

test("sidebar sits on the right and reaches all nine pages", async ({ page }) => {
  await page.setViewportSize(desktop);
  await page.goto("/");
  const sidebar = page.getByRole("complementary");
  const box = (await sidebar.boundingBox())!;
  expect(box.x + box.width).toBeCloseTo(desktop.width, 0);

  const pages = [
    "מרכז הלמידה",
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

test("bottom bar and its menu reach the other pages on a phone", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/");
  await expect(page.getByRole("complementary")).toBeHidden();
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  await bar.getByRole("link", { name: "למידה" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "מרכז הלמידה" })).toBeVisible();
  for (const name of ["בחינה בעל פה", "סימולטור בגרות", "חומרי לימוד", "ההתקדמות שלי", "הגדרות"]) {
    await bar.getByRole("button", { name: "עוד" }).click();
    await page.getByRole("dialog").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  }
});

test("mixed practice runs to the summary and is saved", async ({ page, student }) => {
  await page.goto("/practice/mixed");
  const main = page.getByRole("main");
  for (let i = 0; i < 6; i++) {
    await expect(main.getByText(`${i + 1} מתוך 6`)).toBeVisible();
    if (await main.getByRole("button", { name: "בדיקת התשובה" }).isVisible()) {
      await main.locator("button[aria-pressed]").first().click();
      await main.getByRole("button", { name: "בדיקת התשובה" }).click();
      await main.getByRole("button", { name: "המשך" }).click();
    } else if (await main.getByRole("textbox").isVisible()) {
      await main.getByRole("textbox").fill("תשובה");
      await main.getByRole("button", { name: "השוואה לתשובה לדוגמה" }).click();
      await main.getByRole("checkbox").first().click();
      await main.getByRole("button", { name: "המשך" }).click();
    } else {
      await main.getByRole("button", { name: /^המושג/ }).click();
      await main.getByRole("button", { name: "ידעתי" }).click();
    }
  }
  await expect(page.getByRole("heading", { name: "התרגול הסתיים" })).toBeVisible();
  await expect(page.getByText("התוצאה נשמרה")).toBeVisible();

  const { data } = await admin
    .from("practice_sessions")
    .select("mode, status, total_items, answered_items, student_answers (id)")
    .eq("user_id", student.id);
  expect(data).toHaveLength(1);
  expect(data![0]).toMatchObject({ mode: "mixed", status: "completed", answered_items: 6 });
  expect(data![0].student_answers).toHaveLength(6);

  await page.goto("/statistics");
  await expect(page.getByText("ציון תרגול ממוצע", { exact: true })).toBeVisible();
  await expect(page.getByText("עוד אין ציונים")).toBeHidden();
});

test("tutor says it is not connected instead of answering", async ({ page }) => {
  await page.goto("/tutor");
  await expect(page.getByText("זו שיחה לדוגמה")).toBeVisible();
  await page.getByRole("textbox", { name: "הודעה למורה" }).fill("מהי דמוקרטיה?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("אין כאן תשובה אמיתית")).toBeVisible();
  await expect(page.getByText("זו שיחה לדוגמה")).toBeHidden();
});

test("oral exam goes through start, answers and end", async ({ page }) => {
  await page.setViewportSize(phone);
  await page.goto("/oral-exam");
  await page.getByRole("button", { name: "התחלת הבחינה" }).click();
  await expect(page.getByRole("timer")).toContainText("14:5");
  await page.getByRole("button", { name: "התחלת תשובה" }).click();
  await expect(page.getByRole("status")).toContainText("הדגמת הקלטה");
  await page.getByRole("button", { name: "סיום התשובה" }).click();
  await expect(page.getByText("שאלה 2 מתוך 4")).toBeVisible();
  await page.getByRole("button", { name: "סיום הבחינה" }).click();
  await expect(page.getByRole("heading", { name: "הבחינה הסתיימה" })).toBeVisible();
});

test("simulator keeps answers between parts and submits", async ({ page }) => {
  await page.goto("/simulator");
  await page.getByRole("button", { name: "התחלת הסימולציה" }).click();
  await page.getByRole("textbox").first().fill("תשובה ראשונה");
  await page.getByRole("button", { name: "לפרק הבא" }).click();
  await page.getByRole("button", { name: "לפרק הקודם" }).click();
  await expect(page.getByRole("textbox").first()).toHaveValue("תשובה ראשונה");
  await page.getByRole("button", { name: "הגשה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "הגשה" }).click();
  await expect(page.getByText("1 מתוך 9")).toBeVisible();
});

test("materials accepts valid files and explains rejected ones", async ({ page }) => {
  await page.goto("/materials");
  await page.waitForLoadState("networkidle");
  await page.locator("input[type=file]").setInputFiles([
    { name: "סיכום.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") },
    { name: "app.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") },
  ]);
  await expect(page.getByText("נבחר, לא הועלה")).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("סוג הקובץ לא נתמך");
  await page.getByRole("button", { name: "הסרת סיכום.pdf" }).click();
  await expect(page.getByText("נבחר, לא הועלה")).toBeHidden();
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
  await expect(page.getByText("עוד 51 שיעורים להשלמת החומר")).toBeVisible();
  await expect(page.getByText("אין עדיין")).toBeVisible();
  await expect(page.getByText("אחרי כמה תרגולים יופיעו כאן")).toBeVisible();
  await page.goto("/statistics");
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

test("a failed save is shown and can be repeated", async ({ page, student }) => {
  await page.route("**/api/practice/answers", (route) => route.abort());
  await page.goto("/practice/flashcards");
  const main = page.getByRole("main");
  for (let i = 0; i < 6; i++) {
    await main.getByRole("button", { name: /^המושג/ }).click();
    await main.getByRole("button", { name: "ידעתי" }).click();
  }
  await expect(page.getByText("חלק מהתשובות לא נשמרו")).toBeVisible();
  await page.unroute("**/api/practice/answers");
  await page.getByRole("button", { name: "שמירה מחדש" }).click();
  await expect(page.getByText("התוצאה נשמרה")).toBeVisible();
  const { count } = await admin
    .from("student_answers")
    .select("id", { count: "exact", head: true })
    .eq("user_id", student.id);
  expect(count).toBe(6);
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
