import type { Page } from "@playwright/test";

import { expectFits, openBoxes } from "./layout";
import { addHistory, addOralExam, addRound, addStudyTime, addWrittenExam } from "./learning-data";
import { card, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin } from "./support";

const main = (page: Page) => page.getByRole("main");
const recommendation = (page: Page, text: string) =>
  main(page).getByRole("listitem").filter({ hasText: text });

test("a new student gets a plan, and nothing is claimed about results", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "התוכנית להיום" })).toBeVisible();
  await expect(page.getByRole("link", { name: /העלאת חומר לימוד/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "מה כדאי לחזק" })).toHaveCount(0);
  await page.goto("/statistics");
  await expect(page.getByText("עוד אין המלצות")).toBeVisible();
  await page.getByRole("link", { name: "להיסטוריית הלמידה" }).click();
  await expect(page.getByText("ההיסטוריה עוד ריקה")).toBeVisible();
});

test("one wrong answer is not a weakness, and several are", async ({ page, student }) => {
  const topic = "עקרון שלטון החוק";
  await addRound(student.id, 2, [{ topic, chapter: "rule-of-law", scores: [0] }]);
  await page.goto("/statistics");
  await expect(page.getByText("עוד אין המלצות")).toBeVisible();
  await openBoxes(page);
  await expect(page.getByText("בנושא אחד עוד אין מספיק תשובות כדי לקבוע.")).toBeVisible();

  await addRound(student.id, 1, [{ topic, chapter: "rule-of-law", scores: [0, 40] }]);
  await page.reload();
  const item = recommendation(page, `כדאי לחזור על ${topic}.`);
  await expect(item).toContainText("ממוצע 13 ב־3 התשובות האחרונות");
  // The plan of the day was made when the app opened, before these answers.
  await admin.from("study_plans").delete().eq("user_id", student.id);
  await page.goto("/");
  await expect(recommendation(page, `כדאי לחזור על ${topic}.`)).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`חיזוק: ${topic}`) })).toBeVisible();
});

test("recommendations follow from the saved results, and start the right practice", async ({
  page,
  student,
}) => {
  await addHistory(student.id);
  await page.goto("/statistics");
  for (const text of [
    "כדאי לחזור על עקרון שלטון החוק.",
    "אתה מבין את ההגדרה של פלורליזם, אבל מתקשה ליישם אותה.",
    "השתפרת מאוד בנושא זכויות האדם והאזרח.",
    "יש טעויות שחוזרות על עצמן.",
  ]) {
    await expect(recommendation(page, text)).toBeVisible();
  }
  await recommendation(page, "יש טעויות שחוזרות").getByRole("button").click();
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 });
  const { data } = await admin
    .from("practice_sessions")
    .select("focus")
    .eq("id", page.url().split("/").at(-1)!)
    .single();
  expect(data!.focus).toBe("mistakes");
});

for (const [name, viewport] of Object.entries({
  phone: { width: 375, height: 812 },
  desktop: { width: 1440, height: 900 },
})) {
  test(`the dashboard shows every kind of progress on a ${name}`, async ({ page, student }) => {
    await page.setViewportSize(viewport);
    await addHistory(student.id);
    await page.goto("/statistics");
    await openBoxes(page);
    for (const name of [
      "ציון ממוצע בכל שבוע",
      "הציון בכל בחינה בעל פה",
      "הציון בכל בחינה בכתב",
      "דקות למידה בכל יום השבוע",
    ]) {
      await expect(page.getByRole("figure", { name })).toBeVisible();
    }
    const oral = page.getByRole("figure", { name: "הציון בכל בחינה בעל פה" });
    await expect(oral.getByRole("button")).toHaveCount(3);
    await expect(oral.getByRole("button").last()).toHaveAccessibleName(/: 74, בחינה קצרה$/);
    await expect(page.getByText("ציון בכל בחינה, עלייה של 26 נקודות")).toBeVisible();
    await page.getByRole("tab", { name: "8 שבועות" }).click();
    await expect(page.getByRole("figure", { name: "דקות למידה בכל שבוע" })).toBeVisible();
    await expectFits(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "מה כדאי לחזק" })).toBeVisible();
    await openBoxes(page);
    await expectFits(page);
  });
}

test("the history keeps everything, by day and by kind", async ({ page, student }) => {
  const round = await addRound(student.id, 3, [
    { topic: "ריבונות", chapter: "nation-state", scores: [100, 50] },
  ]);
  await addOralExam(student.id, 2, 81);
  await addWrittenExam(student.id, 1, 64);
  await addStudyTime(student.id, { 3: 25 });
  await page.goto("/statistics/history");
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveCount(3);
  await expect(page.getByText("25 דקות של למידה")).toBeVisible();
  const links = main(page).getByRole("listitem").getByRole("link", { name: /ציון/ });
  await expect(links).toHaveText([/בחינה קצרה.*64/, /בחינה קצרה.*81/, /תרגול מעורב.*75/]);

  await page.getByRole("link", { name: "תרגולים" }).click();
  await expect(links).toHaveCount(1);
  await links.click();
  await expect(page).toHaveURL(new RegExp(round));
  await page.goto("/statistics/history?kind=nope&before=nope");
  await expect(links).toHaveCount(3);
});

test("a long history continues on the next page", async ({ page, student }) => {
  await Promise.all(Array.from({ length: 45 }, (_, i) => addOralExam(student.id, i + 1, 50 + i)));
  await page.goto("/statistics/history");
  const links = main(page).getByRole("listitem").getByRole("link", { name: /ציון/ });
  await expect(links).toHaveCount(40);
  await page.getByRole("link", { name: "פריטים ישנים יותר" }).click();
  await expect(links).toHaveCount(5);
  await expect(links.last()).toContainText("94");
  await expect(page.getByRole("link", { name: "פריטים ישנים יותר" })).toHaveCount(0);
});

test("the plan is kept for the day, follows what was done, and can be renewed", async ({
  page,
  student,
}) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /העלאת חומר לימוד/ })).toBeVisible();

  // Once there is material the plan has a lesson in it.
  const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";
  await upload(page, textFile("חומר.txt", rule));
  await expect(card(page, "חומר.txt")).toContainText("הושלם", { timeout: 30_000 });
  await page.goto("/");
  const step = page.getByRole("link", { name: /השיעור הבא שיש לו חומר/ });
  await expect(step).toHaveCount(1);
  await expect(page.getByRole("link", { name: /העלאת חומר לימוד/ })).toHaveCount(0);
  const { data: first } = await admin.from("study_plans").select("*").eq("user_id", student.id);
  expect(first).toHaveLength(1);

  // New results do not change the plan under the student's hands.
  await addRound(student.id, 1, [{ topic: "סובלנות", chapter: "democracy", scores: [0, 0, 0] }]);
  await page.reload();
  await expect(step).toBeVisible();
  await expect(page.getByText("חיזוק: סובלנות")).toHaveCount(0);

  const lesson = first![0].steps.find((item: { kind: string }) => item.kind === "lesson").lesson.id;
  await admin
    .from("learning_progress")
    .upsert({ user_id: student.id, lesson_id: lesson, status: "completed" });
  await page.reload();
  await expect(page.getByRole("link", { name: /הושלם$/ }).first()).toBeVisible();

  await page.getByRole("button", { name: "עדכון התוכנית" }).click();
  await expect(page.getByText("חיזוק: סובלנות")).toBeVisible();
  await expect(page.getByRole("link", { name: /הושלם$/ }).first()).toBeVisible();
});
