import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { expectFits, openBoxes } from "./layout";
import { card as documentCard, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin, directClient, fillLogin, openAs, password } from "./support";

const definitions: Record<string, string> = {
  פלורליזם: "ההכרה בקיומן של קבוצות שונות בחברה ובזכותן להתארגן ולפעול.",
  סובלנות: "הנכונות לקבל דעות ומעשים שמנוגדים לעמדתו של האדם.",
  הסכמיות: "הסכמה רחבה בחברה על ערכים ועל כללים משותפים של המשחק.",
  ריבונות: "הסמכות העליונה של המדינה לקבל החלטות בתחומי שטחה.",
};
const material = Object.entries(definitions).map(([term, text]) => `${term}: ${text}`);

async function addMaterial(page: Page) {
  await upload(page, textFile("מושגים.txt", material.join("\n")));
  await expect(documentCard(page, "מושגים.txt")).toContainText("הושלם", { timeout: 30_000 });
}

/** Starts a round with the form, and waits for its first question. */
async function startRound(page: Page, mode: string, options: { chapter?: string } = {}) {
  await page.goto("/practice");
  await page.getByRole("radio", { name: mode }).check({ force: true });
  if (options.chapter) {
    await page.getByText("פרק, רמה ואורך").click();
    await page.getByRole("combobox", { name: "פרק" }).click();
    await page.getByRole("option", { name: options.chapter }).click();
  }
  await page.getByRole("button", { name: "התחלת התרגול" }).click();
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 });
  await expect(main(page).getByText(/^1 מתוך/)).toBeVisible();
}

const main = (page: Page) => page.getByRole("main");
const button = (page: Page, name: string | RegExp) => main(page).getByRole("button", { name });
const next = (page: Page) => button(page, /^(המשך|לסיכום)$/).click();
const finished = (page: Page) => page.getByRole("heading", { name: "התרגול הסתיים" });

async function savedAnswers(studentId: string) {
  const { data } = await admin
    .from("student_answers")
    .select("*, question:practice_questions(*)")
    .eq("user_id", studentId)
    .order("created_at")
    .order("position");
  return data!;
}

/** The question on the screen, as it is saved. */
async function currentQuestion(page: Page, studentId: string, position: number) {
  const session = page.url().split("/").at(-1)!;
  const { data } = await admin
    .from("practice_session_items")
    .select("question:practice_questions(*), card:flashcards(*)")
    .eq("session_id", session)
    .eq("user_id", studentId)
    .eq("position", position)
    .single();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return data as any;
}

async function choose(page: Page, option: string) {
  await main(page).locator("button[aria-pressed]", { hasText: option }).click();
  await button(page, "בדיקת התשובה").click();
}

test("multiple choice: written from the material for a chapter, graded and saved", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות סגורות", { chapter: "שלטון החוק" });
  for (let i = 0; i < 5; i++) {
    const { question } = await currentQuestion(page, student.id, i);
    expect(question).toMatchObject({ owner_id: student.id, chapter_id: "rule-of-law" });
    expect(question.fact_ids).toHaveLength(1);
    const right = question.options[question.correct_index];
    await expect(button(page, "בדיקת התשובה")).toBeDisabled();
    await choose(page, i === 0 ? question.options.find((o: string) => o !== right) : right);
    await expect(main(page).getByText(i === 0 ? "לא בדיוק" : "תשובה נכונה")).toBeVisible();
    await expect(main(page).getByText(definitions[right])).toBeVisible();
    await expect(main(page).getByRole("link", { name: /מושגים\.txt/ })).toBeVisible();
    await next(page);
  }
  await expect(finished(page)).toBeVisible();
  await expect(page.getByRole("img", { name: /הציון הממוצע/ })).toContainText("80");
  const answers = await savedAnswers(student.id);
  expect(answers.map((answer) => answer.score)).toEqual([0, 100, 100, 100, 100]);

  await page.reload();
  await expect(finished(page)).toBeVisible();
  await page.goto("/statistics");
  await openBoxes(page);
  await expect(page.getByText("עוד אין ציונים")).toBeHidden();
});

test("fill in the blank: a typo is accepted and a wrong word is not", async ({ page, student }) => {
  await addMaterial(page);
  await startRound(page, "השלמת משפטים");
  for (let i = 0; i < 5; i++) {
    const { question } = await currentQuestion(page, student.id, i);
    const [answer] = question.answers as string[];
    const typed = i === 0 ? "חוקה" : i === 1 ? answer.replace(/.$/, "ש") : answer;
    await main(page).getByRole("textbox", { name: "המושג החסר" }).fill(typed);
    await page.keyboard.press("Enter");
    await expect(
      main(page).getByText(["לא בדיוק", "נכון, עם שגיאת כתיב"][i] ?? "נכון", { exact: true }),
    ).toBeVisible();
    await next(page);
  }
  await expect(finished(page)).toBeVisible();
  const answers = await savedAnswers(student.id);
  expect(answers.map((answer) => answer.score)).toEqual([0, 100, 100, 100, 100]);
  expect(answers[0].answer_text).toBe("חוקה");
});

test("matching: concepts are paired with definitions, with a share of the points", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "התאמה");
  // The four concepts make one matching question, and the app does not repeat it.
  await expect(main(page).getByText("נמצאו 1 מתוך 5")).toBeVisible();
  const terms = Object.keys(definitions);
  await expect(button(page, "בדיקת ההתאמות")).toBeDisabled();
  const pairs = [
    [terms[0], terms[1]],
    [terms[1], terms[0]],
    [terms[2], terms[2]],
    [terms[3], terms[3]],
  ];
  for (const [term, definitionOf] of pairs) {
    await main(page).getByRole("group", { name: "המושגים" }).getByText(term).click();
    await main(page).locator("li button", { hasText: definitions[definitionOf] }).click();
  }
  await button(page, "בדיקת ההתאמות").click();
  await expect(main(page).getByText("2 מתוך 4 נכונות")).toBeVisible();
  await next(page);
  await expect(finished(page)).toBeVisible();
  const [answer] = await savedAnswers(student.id);
  expect(answer).toMatchObject({ score: 50, is_correct: false });
  expect(answer.matches).toHaveLength(4);
});

test("open questions: the full feedback is shown, saved and still there later", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות פתוחות");
  const { question } = await currentQuestion(page, student.id, 0);
  const box = main(page).getByRole("textbox", { name: "התשובה שלך" });
  await box.fill(`${question.model_answer}\nלדוגמה, מפלגות רבות בכנסת.\nזה תמיד כך בכל מדינה.`);
  await button(page, "שליחה לבדיקה").click();
  for (const heading of [
    "מה נכון בתשובה",
    "מה חסר",
    "מה לא נכון או לא קשור",
    "איך לשפר",
    "תשובה לדוגמה",
  ]) {
    await expect(main(page).getByRole("heading", { name: heading })).toBeVisible();
  }
  for (const name of ["דיוק", "הבנה", "מונחים", "שלמות", "יישום", "רלוונטיות"]) {
    await expect(main(page).getByRole("progressbar", { name })).toBeVisible();
  }
  // 60 points for the concept, half of 40 for the example, less 10% for the mistake.
  await expect(main(page).getByRole("img", { name: /הציון/ })).toContainText("72");
  await next(page);

  // An answer that is not about the question earns nothing, however long it is.
  await box.fill("הכנסת אישרה את התקציב. ".repeat(20));
  // On a phone the grade comes up to the top, out from behind the button that goes on.
  await page.setViewportSize({ width: 390, height: 660 });
  await button(page, "שליחה לבדיקה").click();
  await expect(main(page).getByRole("img", { name: /הציון/ })).toContainText("0");
  const grade = main(page).getByRole("img", { name: /הציון/ });
  await expect.poll(async () => (await grade.boundingBox())?.y).toBeLessThan(200);

  const answers = await savedAnswers(student.id);
  expect(answers.map(({ score, is_correct, status }) => [score, is_correct, status])).toEqual([
    [72, true, "graded"],
    [0, false, "graded"],
  ]);
  expect(answers[0].feedback.mistakes).toHaveLength(1);

  // The round continues where it stopped.
  await page.reload();
  await expect(main(page).getByText(/^3 מתוך 5/)).toBeVisible();
});

test("an answer that was not sent yet is still there after the page was closed", async ({
  page,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות פתוחות");
  const box = main(page).getByRole("textbox", { name: "התשובה שלך" });
  await box.fill("פלורליזם הוא הכרה");
  await page.reload();
  await expect(box).toHaveValue("פלורליזם הוא הכרה");
  await button(page, "שליחה לבדיקה").click();
  await expect(button(page, /^(המשך|לסיכום)$/)).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => localStorage.getItem("drafts"))).toBeNull();
});

test("a student whose session ended signs in and comes back to the same answer", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות פתוחות");
  const address = page.url();
  const box = main(page).getByRole("textbox", { name: "התשובה שלך" });
  await box.fill("פלורליזם הוא הכרה");
  // The page is loaded again just after the round was made, and that would notice it first.
  await page.waitForLoadState("networkidle");
  await page.context().clearCookies();
  await button(page, "שליחה לבדיקה").click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await fillLogin(page, student.email, password);
  await expect(page).toHaveURL(address);
  await expect(box).toHaveValue("פלורליזם הוא הכרה");
});

test("an open answer waits when the AI fails, and is graded later", async ({ page, student }) => {
  await addMaterial(page);
  await startRound(page, "שאלות פתוחות");
  const box = main(page).getByRole("textbox", { name: "התשובה שלך" });
  const { question } = await currentQuestion(page, student.id, 0);
  await box.fill(`${question.model_answer}\nבדיקהנכשלת${randomUUID()}`);
  await button(page, "שליחה לבדיקה").click();
  await expect(main(page).getByText("התשובה נשמרה, אבל עוד לא נבדקה.")).toBeVisible();
  await button(page, "לנסות לבדוק שוב").click();
  await expect(main(page).getByRole("img", { name: /הציון/ })).toContainText("60");
  await next(page);

  await box.fill(`${question.model_answer}\nבדיקהנכשלת${randomUUID()}`);
  await button(page, "שליחה לבדיקה").click();
  await expect(main(page).getByText("התשובה נשמרה, אבל עוד לא נבדקה.")).toBeVisible();
  await page.goto("/practice");
  await expect(main(page).getByText("תשובה פתוחה אחת נשמרה ומחכה")).toBeVisible();
  await button(page, "לבדוק עכשיו").click();
  await expect(main(page).getByText("תשובה פתוחה אחת נשמרה ומחכה")).toBeHidden();
  const answers = await savedAnswers(student.id);
  expect(answers.map((answer) => answer.status)).toEqual(["graded", "graded"]);
});

test("flashcards: made from the definitions, and scheduled by how well they were known", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "כרטיסיות");
  // The four definitions make four cards.
  const ratings = ["ידעתי", "כמעט ידעתי", "לא ידעתי", "ידעתי"];
  const cardIds: string[] = [];
  for (const [i, rating] of ratings.entries()) {
    const { card } = await currentQuestion(page, student.id, i);
    cardIds.push(card.id);
    expect(card.back).toContain(definitions[card.front]);
    await expect(button(page, "כמעט ידעתי")).toBeDisabled();
    await button(page, /^המושג/).click();
    await main(page).getByRole("button", { name: rating, exact: true }).click();
    await expect(main(page).getByText(`${Math.min(i + 2, 4)} מתוך 4`)).toBeVisible();
  }
  await expect(finished(page)).toBeVisible();

  const { data } = await admin.from("flashcard_reviews").select("*").eq("user_id", student.id);
  const review = (index: number) => data!.find((row) => row.flashcard_id === cardIds[index])!;
  expect(review(0)).toMatchObject({ last_rating: "known", interval_days: 2, streak: 1 });
  expect(review(1)).toMatchObject({ last_rating: "almost", interval_days: 1, streak: 0 });
  expect(review(2)).toMatchObject({ last_rating: "unknown", interval_days: 0, streak: 0 });
  const minutes = (Date.parse(review(2).due_at) - Date.now()) / 60_000;
  expect(minutes).toBeGreaterThan(8);
  expect(minutes).toBeLessThan(11);

  // What is due comes first in the next round.
  await admin
    .from("flashcard_reviews")
    .update({ due_at: new Date(Date.now() - 1000).toISOString() })
    .eq("user_id", student.id)
    .eq("flashcard_id", cardIds[2]);
  await page.goto("/practice");
  await button(page, /כרטיסיות להיום/).click();
  await expect(page).toHaveURL(/\/practice\/rounds\//);
  expect((await currentQuestion(page, student.id, 0)).card.id).toBe(cardIds[2]);
});

test("cards do not wait for the server, and one that was not saved comes back", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "כרטיסיות");
  const rate = async (name: string) => {
    await button(page, /^המושג/).click();
    await main(page).getByRole("button", { name, exact: true }).click();
  };
  let fail = () => {};
  const held = new Promise<void>((resolve) => (fail = resolve));
  await page.route("**/answers", async (route) => {
    await held;
    await route.abort();
  });
  const first = await button(page, /^המושג/).textContent();
  await rate("ידעתי");
  await expect(main(page).getByText("2 מתוך 4")).toBeVisible();
  fail();
  await expect(main(page).getByText("אין חיבור לשרת")).toBeVisible();
  await expect(main(page).getByText("1 מתוך 4")).toBeVisible();
  expect(await button(page, /^המושג/).textContent()).toBe(first);

  await page.unroute("**/answers");
  for (let i = 0; i < 4; i++) {
    await expect(main(page).getByText(`${i + 1} מתוך 4`)).toBeVisible();
    await rate("ידעתי");
  }
  await expect(finished(page)).toBeVisible();
  const { count } = await admin
    .from("flashcard_reviews")
    .select("*", { count: "exact", head: true })
    .eq("user_id", student.id);
  expect(count).toBe(4);
});

test("mistakes come back until they are right, and weak topics get a round", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות סגורות");
  const missed = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const { question } = await currentQuestion(page, student.id, i);
    const right = question.options[question.correct_index];
    const isWrong = right === "פלורליזם" || right === "סובלנות";
    if (isWrong) missed.add(question.id);
    await choose(page, isWrong ? "מושג רחוק" : right);
    await next(page);
  }
  expect(missed.size).toBeGreaterThanOrEqual(2);
  await button(page, "תיקון הטעויות").click();
  await expect(page.getByRole("heading", { name: "תיקון טעויות" })).toBeVisible();
  await expect(main(page).getByText(`1 מתוך ${missed.size}`)).toBeVisible();
  // Wrong again the first time, and right after that.
  for (let i = 0; i < missed.size; i++) {
    const { question } = await currentQuestion(page, student.id, i);
    expect(missed).toContain(question.id);
    await choose(page, i === 0 ? "מושג רחוק" : question.options[question.correct_index]);
    await next(page);
  }
  await expect(finished(page)).toBeVisible();

  await page.goto("/practice");
  await expect(button(page, /תיקון טעויות/)).toContainText("שאלה אחת");
  await expect(page.getByRole("heading", { name: "טעויות שחוזרות" })).toBeVisible();
  await button(page, /חיזוק נושאים חלשים/).click();
  await expect(page.getByRole("heading", { name: "חיזוק נושאים חלשים" })).toBeVisible({
    timeout: 20_000,
  });
  const { data } = await admin
    .from("practice_sessions")
    .select("focus, status")
    .eq("user_id", student.id)
    .order("created_at");
  expect(data!.map((session) => session.focus)).toEqual(["all", "mistakes", "weak"]);
});

test("mixed practice has every type, fits the screen and is saved", async ({ page, student }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 640 });
  await addMaterial(page);
  await page.goto("/practice");
  await page.getByText("פרק, רמה ואורך").click();
  await page.getByRole("radio", { name: "10", exact: true }).check({ force: true });
  await button(page, "התחלת התרגול").click();
  await expect(page).toHaveURL(/\/practice\/rounds\//, { timeout: 20_000 });
  const types = new Set<string>();
  for (let i = 0; i < 10; i++) {
    await expect(main(page).getByText(`${i + 1} מתוך 10`)).toBeVisible();
    const { question, card } = await currentQuestion(page, student.id, i);
    types.add(question?.question_type ?? "flashcard");
    await expectFits(page);
    if (card) {
      await button(page, /^המושג/).click();
      await main(page).getByRole("button", { name: "ידעתי", exact: true }).click();
      continue;
    }
    if (question.question_type === "multiple-choice") {
      await choose(page, question.options[question.correct_index]);
    } else if (question.question_type === "fill-blank") {
      await main(page).getByRole("textbox").fill(question.answers[0]);
      await button(page, "בדיקת התשובה").click();
    } else if (question.question_type === "open") {
      await main(page).getByRole("textbox").fill(`${question.model_answer}\nלדוגמה, מפלגות.`);
      await button(page, "שליחה לבדיקה").click();
    } else {
      for (const pair of question.pairs) {
        await main(page).getByRole("group", { name: "המושגים" }).getByText(pair.term).click();
        await main(page).locator("li button", { hasText: pair.definition }).click();
      }
      await button(page, "בדיקת ההתאמות").click();
    }
    await expect(button(page, /^(המשך|לסיכום)$/)).toBeVisible();
    await expectFits(page);
    await next(page);
  }
  await expect(finished(page)).toBeVisible();
  await expectFits(page);
  for (const row of await main(page).locator("summary:visible").all()) await row.click();
  await expectFits(page);
  expect(types.size).toBe(5);

  const { data } = await admin
    .from("practice_sessions")
    .select("mode, status, answered_items, total_items")
    .eq("user_id", student.id);
  expect(data).toEqual([
    { mode: "mixed", status: "completed", answered_items: 10, total_items: 10 },
  ]);
  expect(await savedAnswers(student.id)).toHaveLength(10);
  await page.goto("/practice");
  await expectFits(page);
});

test("without material there is nothing made up to practise", async ({ page, baseURL }) => {
  await page.goto("/practice");
  await expect(main(page).getByRole("link", { name: "להעלאת חומרים" })).toBeVisible();
  await expect(button(page, "התחלת התרגול")).toBeHidden();
  await expect(button(page, /כרטיסיות להיום/)).toBeDisabled();
  const response = await page.context().request.post("/api/practice/rounds", {
    headers: { Origin: baseURL! },
    data: { mode: "flashcards", focus: "all", difficulty: null, count: 5 },
  });
  expect(response.status()).toBe(409);
});

test("a lost answer can be sent again", async ({ page, student }) => {
  await addMaterial(page);
  await startRound(page, "שאלות סגורות");
  await page.route("**/answers", (route) => route.abort());
  await main(page).locator("button[aria-pressed]").first().click();
  await button(page, "בדיקת התשובה").click();
  await expect(main(page).getByRole("alert")).toContainText("אין חיבור לשרת");
  expect(await savedAnswers(student.id)).toHaveLength(0);
  await page.unroute("**/answers");
  await button(page, "בדיקת התשובה").click();
  await expect(button(page, /^(המשך|לסיכום)$/)).toBeVisible();
  expect(await savedAnswers(student.id)).toHaveLength(1);
});

test("a round belongs to one student, and an answer counts once", async ({
  page,
  student,
  browser,
  baseURL,
}) => {
  await addMaterial(page);
  await startRound(page, "שאלות סגורות");
  const round = page.url().split("/").at(-1)!;
  const path = `/api/practice/rounds/${round}/answers`;
  const headers = { Origin: baseURL! };
  const data = { position: 0, answer: { type: "multiple-choice", selectedIndex: 0 } };

  const dan = await openAs(browser, baseURL!, "דן");
  await dan.page.goto(`/practice/rounds/${round}`);
  await expect(dan.page.getByRole("heading", { name: "העמוד לא נמצא" })).toBeVisible();
  expect((await dan.context.request.post(path, { headers, data })).status()).toBe(404);
  const direct = await directClient(dan.student.email);
  for (const table of ["practice_session_items", "student_answers", "flashcard_reviews"]) {
    expect((await direct.from(table).select()).data, table).toEqual([]);
  }
  await dan.context.close();

  // Two taps at the same moment, and one after a reload.
  const twice = await Promise.all(
    [0, 1].map(() => page.context().request.post(path, { headers, data })),
  );
  expect(twice.map((answer) => answer.status())).toEqual([200, 200]);
  await page.context().request.post(path, {
    headers,
    data: { position: 0, answer: { type: "multiple-choice", selectedIndex: 1 } },
  });
  const answers = await savedAnswers(student.id);
  expect(answers).toHaveLength(1);
  expect(answers[0].selected_index).toBe(0);

  // Nobody can write a grade past the server.
  const own = await directClient(student.email);
  const forged = await own.from("student_answers").insert({
    user_id: student.id,
    session_id: round,
    position: 1,
    question_id: answers[0].question_id,
    score: 100,
    is_correct: true,
  });
  expect(forged.error?.code).toBe("42501");
});

test("a round has the whole screen of a phone, and the X brings the bars back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addMaterial(page);
  await startRound(page, "שאלות סגורות");
  const bar = page.getByRole("navigation", { name: "ניווט תחתון" });
  await expect(bar).toBeHidden();
  await expect(page.getByRole("banner")).toBeHidden();
  await expect(button(page, "בדיקת התשובה")).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "חזרה לתרגול" }).click();
  await expect(page).toHaveURL(/\/practice$/);
  await expect(bar).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
});
