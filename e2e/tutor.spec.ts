import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import { card, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin, directClient, openAs } from "./support";

const rule = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";

async function addMaterial(page: Page) {
  await upload(page, textFile("חומר.txt", rule));
  await expect(card(page, "חומר.txt")).toContainText("הושלם", { timeout: 30_000 });
}

const messageBox = (page: Page) => page.getByRole("textbox", { name: "הודעה למורה" });
const log = (page: Page) => page.getByRole("log");

async function ask(page: Page, text: string) {
  await messageBox(page).fill(text);
  await page.keyboard.press("Enter");
}

test("answers from the material, with a source that opens, and keeps the conversation", async ({
  page,
  student,
}) => {
  await addMaterial(page);
  await page.goto("/tutor");
  await ask(page, "מהו שלטון החוק?");
  const fromFile = log(page).locator('[data-part="source"]');
  await expect(fromFile).toContainText(rule);
  // The sentence with a year that is not in the file is left out.
  await expect(log(page)).not.toContainText("1949");
  await expect(log(page).locator('[data-part="extra"]')).toContainText("לא מהחומרים שלך");

  await fromFile.getByRole("button", { name: "מקור 1" }).click();
  await expect(page.getByRole("dialog").getByRole("blockquote")).toContainText("שלטון החוק");
  await expect(page.getByRole("dialog").getByRole("link", { name: /חלק 1/ }).first()).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(page).toHaveURL(/\/tutor\?c=/);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: "תן לי דוגמה" }).click();
  await expect(log(page).locator('[data-part="source"]')).toHaveCount(2);
  // A long answer is read from its start, so the question stays at the top.
  await expect(page.getByRole("button", { name: "שליחה" })).toBeVisible();
  await expect(log(page).getByText("תן לי דוגמה")).toBeInViewport();

  await page.reload();
  await expect(log(page).getByText("מהו שלטון החוק?")).toBeVisible();
  await expect(log(page).locator('[data-part="source"]')).toHaveCount(2);

  // The vectors are saved just after the document is shown as completed.
  const readChunks = async () => {
    const { data } = await admin
      .from("search_chunks")
      .select("kind, embedding")
      .eq("user_id", student.id);
    return data!.map((chunk) => `${chunk.kind} ${Boolean(chunk.embedding)}`).sort();
  };
  await expect.poll(readChunks).toEqual(["concept true", "passage true"]);
});

test("says when the material has no answer", async ({ page }) => {
  await page.goto("/tutor");
  await expect(page.getByText("עוד אין חומרי לימוד בחשבון")).toBeVisible();
  await ask(page, "מהו פלורליזם?");
  await expect(log(page).locator('[data-part="missing"]')).toContainText("לא מופיע בחומרים");
  await expect(log(page).getByRole("button", { name: /^מקור/ })).toHaveCount(0);
});

test("a quiz hides its answer, and a wrong try gets a hint", async ({ page }) => {
  await addMaterial(page);
  await page.goto("/tutor");
  await page.getByRole("button", { name: "תבחן אותי" }).click();
  await expect(log(page).locator('[data-part="question"]')).toContainText("איזה עיקרון");
  await expect(page.getByRole("button", { name: "שליחה" })).toBeVisible();
  await expect(log(page)).not.toContainText("התשובה הסודית");
  await ask(page, "לא יודע");
  await expect(log(page).locator('[data-part="hint"]')).toContainText("כדאי לחשוב על החוק");
});

test("conversations are listed, renamed, opened and deleted", async ({ page, student }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/tutor");
  const list = page.getByRole("complementary", { name: "השיחות שלי" });
  await ask(page, "שאלה ראשונה");
  const first = list.getByRole("button", { name: "שיחה לדוגמה", exact: true });
  await expect(first).toBeVisible();
  await list.getByRole("button", { name: /^אפשרויות/ }).click();
  await page.getByRole("button", { name: "שינוי שם" }).click();
  await page.getByRole("textbox", { name: "שם השיחה" }).fill("הראשונה");
  await page.getByRole("button", { name: "שמירה" }).click();

  await list.getByRole("button", { name: "שיחה חדשה" }).click();
  await expect(page.getByRole("heading", { name: "מה נלמד עכשיו?" })).toBeVisible();
  await ask(page, "שאלה שנייה");
  await expect(first).toBeVisible();
  await list.getByRole("button", { name: "הראשונה", exact: true }).click();
  await expect(log(page).getByText("שאלה ראשונה")).toBeVisible();
  await expect(log(page).getByText("שאלה שנייה")).toBeHidden();
  await page.goBack();
  await expect(log(page).getByText("שאלה שנייה")).toBeVisible();

  await list.getByRole("button", { name: "אפשרויות לשיחה הראשונה" }).click();
  await page.getByRole("button", { name: "מחיקה" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "מחיקה" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(list.getByRole("button", { name: "הראשונה", exact: true })).toBeHidden();
  const { data } = await admin
    .from("tutor_conversations")
    .select("title")
    .eq("user_id", student.id);
  expect(data).toEqual([{ title: "שיחה לדוגמה" }]);
});

test("a failed answer is explained and can be repeated", async ({ page, student }) => {
  await page.goto("/tutor");
  await ask(page, `שאלה מורהנכשל${randomUUID().slice(0, 6)}`);
  await expect(log(page).getByRole("alert")).toBeVisible();
  await log(page).getByRole("button", { name: "לנסות שוב" }).click();
  await expect(log(page).locator('[data-part="missing"]')).toBeVisible();
  await expect(log(page).getByRole("alert")).toBeHidden();
  const { data } = await admin
    .from("tutor_messages")
    .select("role")
    .eq("user_id", student.id)
    .order("number");
  expect(data!.map((message) => message.role)).toEqual(["student", "tutor"]);
});

test("without a connection the student keeps the message", async ({ page }) => {
  await page.goto("/tutor");
  await page.route("**/api/tutor/ask", (route) => route.abort());
  await ask(page, "שאלה בלי רשת");
  await expect(log(page).getByRole("alert")).toContainText("החיבור נותק");
  await expect(messageBox(page)).toHaveValue("שאלה בלי רשת");
});

test("an answer appears while it is written, and can be stopped", async ({ page }) => {
  await page.goto("/tutor");
  await ask(page, "לאטלאט בבקשה");
  await expect(log(page).locator('[data-part="extra"]')).toContainText("עוד משפט אחד לאט.");
  await page.getByRole("button", { name: "עצירה" }).click();
  await expect(log(page).getByText("התשובה נעצרה באמצע")).toBeVisible();
  await page.reload();
  await expect(log(page).getByText("התשובה נעצרה באמצע")).toBeVisible();
});

test("another student cannot read, continue or search anything", async ({
  page,
  student,
  browser,
  baseURL,
}) => {
  await addMaterial(page);
  await page.goto("/tutor");
  await ask(page, "מהו שלטון החוק?");
  await expect(page).toHaveURL(/c=/);
  const id = new URL(page.url()).searchParams.get("c")!;
  await expect(page.getByRole("button", { name: "שליחה" })).toBeVisible();

  const other = await openAs(browser, baseURL!);
  await other.page.goto(`/tutor?c=${id}`);
  await expect(other.page.getByText("השיחה לא נמצאה")).toBeVisible();
  const headers = { Origin: baseURL! };
  const request = other.context.request;
  const tries = await Promise.all([
    request.post("/api/tutor/ask", { headers, data: { conversationId: id, message: "היי" } }),
    request.patch(`/api/tutor/conversations/${id}`, { headers, data: { title: "שלי" } }),
  ]);
  expect(tries.map((response) => response.status())).toEqual([404, 404]);

  const client = await directClient(other.student.email);
  for (const table of ["search_chunks", "tutor_conversations", "tutor_messages"]) {
    expect((await client.from(table).select("*")).data).toEqual([]);
  }
  const found = await client.rpc("search_study_material", {
    p_question: "שלטון החוק",
    p_words: ["שלטון"],
  });
  expect(found.data).toEqual([]);
  // Students cannot write the tutor's answers themselves, not even their own.
  const forged = await client
    .from("tutor_messages")
    .insert({ conversation_id: id, user_id: other.student.id, role: "tutor", text: "x" });
  expect(forged.error).not.toBeNull();
  const { data } = await admin.from("tutor_conversations").select("user_id").eq("id", id);
  expect(data).toEqual([{ user_id: student.id }]);
  await other.context.close();
});
