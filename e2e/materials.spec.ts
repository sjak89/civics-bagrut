import { randomUUID } from "node:crypto";

import { expectFits } from "./layout";
import { card, fixture, textFile, upload } from "./materials";
import { expect, test } from "./student";
import { admin, directClient, openAs } from "./support";

test("PDF, Word, PowerPoint, text and picture files go from upload to the knowledge base", async ({
  page,
  student,
}) => {
  test.setTimeout(90_000);
  const names = [
    "separation.pdf",
    "separation.docx",
    "separation.doc",
    "rights.pptx",
    "pluralism.txt",
    "rule-of-law.jpg",
    "rule-of-law.png",
    "scan.pdf",
  ];
  await upload(page, names.map(fixture));
  for (const name of names) {
    await expect(card(page, name)).toContainText("הושלם", { timeout: 60_000 });
  }

  // The files are private and stored under the student's own folder.
  const { data } = await admin.storage.from("study-materials").list(student.id);
  expect(data).toHaveLength(names.length);

  // The analysis is on the document's page, with a link to the source.
  await page.getByRole("link", { name: "תקציר separation.pdf" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "תקציר separation.pdf" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "נושאי הבגרות בקובץ" })).toBeVisible();
  const source = page.getByRole("tabpanel").getByRole("link", { name: /^עמוד/ }).first();
  const href = await source.getAttribute("href");
  expect(href).toMatch(/\/file#page=\d+$/);
  const file = await page.request.get(href!.split("#")[0]);
  expect((await file.body()).subarray(0, 4).toString()).toBe("%PDF");
  await page.getByRole("link", { name: "הטקסט שנקרא" }).click();
  await expect(page.getByRole("heading", { name: "עמוד 1", exact: true })).toBeVisible();

  // The same sentence from several files is one statement with several sources.
  await page.goto("/materials/knowledge");
  await page.getByRole("link", { name: /שלטון החוק/ }).click();
  await expect(page.getByText(/מופיע ב־[2-9] קבצים/).first()).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "תוספת של ה־AI, לא מהחומרים שלך" }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "חסר או לא ברור בחומרים שלך" }).first(),
  ).toBeVisible();
});

test("bad files are refused with a reason", async ({ page }) => {
  await upload(page, [
    { name: "app.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") },
    { name: "שבור.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") },
  ]);
  const uploads = page.getByRole("list", { name: "קבצים בהעלאה" });
  await expect(uploads.getByRole("alert")).toContainText("סוג הקובץ לא נתמך");
  await uploads.getByRole("button", { name: "הסרת app.exe" }).click();
  await expect(uploads).toBeHidden();
  // The second one is found out only when the server opens it.
  await expect(card(page, "שבור.pdf")).toContainText("שגיאה בעיבוד");
  await expect(card(page, "שבור.pdf").getByRole("button", { name: "ניסיון חוזר" })).toBeHidden();
});

test("a failed analysis can be retried and continues", async ({ page }) => {
  await upload(
    page,
    textFile(
      "כשל.txt",
      `כשלחדפעמי${randomUUID()} הוא סימן שגורם לשרת הבדיקות להיכשל בפעם הראשונה בלבד.`,
    ),
  );
  await expect(card(page, "כשל.txt")).toContainText("שגיאה בעיבוד", { timeout: 20_000 });
  await expect(card(page, "כשל.txt")).toContainText("מפתח ה־Gemini");
  await card(page, "כשל.txt").getByRole("button", { name: "ניסיון חוזר" }).click();
  await expect(card(page, "כשל.txt")).toContainText("הושלם", { timeout: 20_000 });
});

test("a lost connection fails the upload, and trying again works", async ({ page }) => {
  await page.route("**/storage/v1/object/upload/sign/**", (route) => route.abort(), { times: 1 });
  await upload(page, fixture("pluralism.txt"));
  const uploads = page.getByRole("list", { name: "קבצים בהעלאה" });
  await expect(uploads.getByRole("alert")).toContainText("ההעלאה נקטעה");
  await uploads.getByRole("button", { name: "ניסיון חוזר" }).click();
  await expect(card(page, "pluralism.txt")).toContainText("הושלם", { timeout: 20_000 });
});

test("deleting a document keeps what other documents say", async ({ page, student }) => {
  const shared = "שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל הרשויות כפופים לחוק באופן שווה.";
  const unique = "חוק שאינו חוקי בעליל הוא פקודה שחובה לסרב לה, כפי שנקבע אחרי הטבח בכפר קאסם.";
  await upload(page, [
    textFile("ראשון.txt", `${shared}\n${unique}`),
    textFile(
      "שני.txt",
      `${shared}\nבית המשפט העליון הוא הערכאה הגבוהה ביותר במערכת המשפט בישראל כולה.`,
    ),
  ]);
  await expect(card(page, "ראשון.txt")).toContainText("הושלם", { timeout: 30_000 });
  await expect(card(page, "שני.txt")).toContainText("הושלם", { timeout: 30_000 });

  await page.getByRole("button", { name: "מחיקת ראשון.txt" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "מחיקת הקובץ" }).click();
  await expect(card(page, "ראשון.txt")).toBeHidden();
  await expect(card(page, "שני.txt")).toBeVisible();

  await page.goto("/materials/knowledge/rule-of-law");
  await expect(page.getByText(shared).first()).toBeVisible();
  await expect(page.getByText(unique)).toHaveCount(0);
  const { data } = await admin.storage.from("study-materials").list(student.id);
  expect(data).toHaveLength(1);
});

test("the same file is not analysed twice", async ({ page }) => {
  await upload(page, fixture("pluralism.txt"));
  await expect(card(page, "pluralism.txt")).toContainText("הושלם", { timeout: 20_000 });
  await page.locator("input[type=file]").setInputFiles(fixture("pluralism.txt"));
  await expect(card(page, "pluralism.txt").filter({ hasText: "כבר נמצא אצלך" })).toBeVisible();
});

test("another student cannot see, open, retry or delete a document", async ({
  page,
  browser,
  baseURL,
}) => {
  await upload(page, fixture("pluralism.txt"));
  await expect(card(page, "pluralism.txt")).toContainText("הושלם", { timeout: 20_000 });
  const href = await page.getByRole("link", { name: /^תקציר/ }).getAttribute("href");
  const id = href!.split("/").at(-1)!;

  const other = await openAs(browser, baseURL!, "דן");
  await other.page.goto(href!);
  await expect(other.page.getByText("סיכום של שרת הבדיקות.")).toHaveCount(0);
  const options = { headers: { Origin: baseURL! }, data: {} };
  const request = other.context.request;
  expect((await request.get(`/api/materials/${id}/file`)).status()).toBe(404);
  expect((await request.post(`/api/materials/${id}/retry`, options)).status()).toBe(404);
  expect((await request.post(`/api/materials/${id}/uploaded`, options)).status()).toBe(404);
  expect((await request.post(`/api/materials/${id}/reviewed`, options)).status()).toBe(404);
  expect((await request.delete(`/api/materials/${id}`, options)).status()).toBe(404);

  // Straight to the database with the public key, as an attacker would.
  const direct = await directClient(other.student.email);
  for (const table of ["document_pages", "document_facts", "knowledge_statements"] as const) {
    expect((await direct.from(table).select("*")).data).toEqual([]);
  }
  expect((await direct.rpc("claim_document_job", { p_lease_seconds: 60 })).error).not.toBeNull();
  await other.context.close();
});

test("the job endpoint needs its secret", async ({ request }) => {
  expect((await request.post("/api/jobs/run")).status()).toBe(401);
  const wrong = { headers: { Authorization: "Bearer wrong" } };
  expect((await request.post("/api/jobs/run", wrong)).status()).toBe(401);
  const right = { headers: { Authorization: "Bearer e2e-jobs-secret" } };
  expect((await request.post("/api/jobs/run", right)).status()).toBe(202);
});

test("a long file name and large text fit the smallest phone", async ({ page }) => {
  const name = `${"סיכום-ארוך-מאוד-לבגרות-באזרחות-".repeat(3)}2027.txt`;
  await page.setViewportSize({ width: 320, height: 568 });
  await upload(page, textFile(name, "שלטון החוק: כל האזרחים וכל הרשויות כפופים לחוק."));
  await expect(card(page, name)).toContainText("הושלם", { timeout: 30_000 });
  for (const route of ["/materials", "/", "/practice"]) {
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => (document.documentElement.dataset.textSize = "large"));
    await expectFits(page);
    // Text that is wider than its own box, as in a tile that is too narrow.
    const spilled = await page.locator("main span.block").evaluateAll((elements) =>
      elements
        .filter((element) => {
          const { overflowX, clipPath } = getComputedStyle(element);
          return (
            element.scrollWidth > element.clientWidth + 1 &&
            overflowX === "visible" &&
            clipPath === "none"
          );
        })
        .map((element) => element.textContent),
    );
    expect(spilled, route).toEqual([]);
  }
});
