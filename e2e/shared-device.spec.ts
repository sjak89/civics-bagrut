import { expect, test, type Page } from "@playwright/test";

import { admin, createStudent, fillLogin, password, type Student } from "./support";

const LESSON = "democracy-1";

async function logIn(page: Page, student: Student) {
  await page.goto("/login");
  await fillLogin(page, student.email, password);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("banner").getByText(student.name)).toBeVisible();
}

async function logOut(page: Page) {
  await page.getByRole("button", { name: "תפריט פרופיל" }).click();
  await page.getByRole("button", { name: "התנתקות" }).click();
  await expect(page).toHaveURL(/\/login/);
}

test("two students on one device each see only their own progress and settings", async ({
  page,
  baseURL,
}) => {
  const [noa, dan] = await Promise.all([createStudent("נועה"), createStudent("דן")]);
  const headers = { Origin: baseURL! };

  await logIn(page, noa);
  const saved = await page.request.put(`/api/lessons/${LESSON}/progress`, {
    headers,
    data: { completed: true },
  });
  expect(saved.status()).toBe(200);
  await page.request.patch("/api/profile", { headers, data: { dailyGoalMinutes: 60 } });
  await page.goto("/learn");
  await expect(page.getByText("1 מתוך 51 שיעורים הושלמו")).toBeVisible();
  const noaPoints = await points(noa);
  expect(noaPoints.completed).toBe(1);

  await logOut(page);
  // The Back button must not bring back what the first student saw.
  await page.goBack().catch(() => {});
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText("1 מתוך 51 שיעורים הושלמו")).toHaveCount(0);

  await logIn(page, dan);
  await expect(page.getByRole("banner").getByText("נועה")).toHaveCount(0);
  await page.goto("/learn");
  await expect(page.getByText("0 מתוך 51 שיעורים הושלמו")).toBeVisible();
  expect(await points(dan)).toEqual({ completed: 0, goal: 30 });

  await logOut(page);
  await logIn(page, noa);
  await page.goto("/learn");
  await expect(page.getByText("1 מתוך 51 שיעורים הושלמו")).toBeVisible();
  expect(await points(noa)).toEqual({ completed: 1, goal: 60 });
});

test("a tab of the first student is loaded again after the second one signs in", async ({
  page,
  context,
}) => {
  const [noa, dan] = await Promise.all([createStudent("נועה"), createStudent("דן")]);
  await logIn(page, noa);
  const other = await context.newPage();
  await other.goto("/");
  await logOut(other);
  await logIn(other, dan);
  // Playwright shows every tab as visible, so the return to the first one is played.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByRole("banner").getByText("דן")).toBeVisible();
  await expect(page.getByRole("banner").getByText("נועה")).toHaveCount(0);
});

test("one student who used up the daily part does not stop another", async ({
  browser,
  baseURL,
}) => {
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
  const ask = async (used: number) => {
    const student = await createStudent();
    const { error } = await admin
      .from("ai_usage")
      .insert({ user_id: student.id, day, kind: "actions", uses: used });
    expect(error).toBeNull();
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    await logIn(page, student);
    const response = await page.request.post("/api/films", {
      headers: { Origin: baseURL! },
      data: { topic: "הפרדת רשויות" },
    });
    const answer = { status: response.status(), text: await response.text() };
    await context.close();
    return answer;
  };
  const refused = await ask(150);
  expect(refused.status).toBe(429);
  expect(refused.text).toContain("אפשר להמשיך מחר");
  expect((await ask(0)).status).toBe(200);
});

test("a full quota is explained to the student", async ({ page }) => {
  await logIn(page, await createStudent());
  // Played here, because a full quota of the stand-in would stop the other tests too.
  // tests/ai/client.test.ts checks that the server answers at once.
  const message = "כמה תלמידים משתמשים עכשיו ב־AI יחד. אפשר לנסות שוב בעוד דקה.";
  await page.route("**/api/tutor/ask", (route) =>
    route.fulfill({ status: 503, json: { error: { code: "quota", message } } }),
  );
  await page.goto("/tutor");
  await page.getByRole("textbox").fill("מהי דמוקרטיה?");
  await page.keyboard.press("Enter");
  await expect(page.getByText(message)).toBeVisible();
});

async function points({ id }: Student) {
  const [{ count }, { data }] = await Promise.all([
    admin
      .from("learning_progress")
      .select("*", { count: "exact", head: true })
      .eq("user_id", id)
      .eq("status", "completed"),
    admin.from("profiles").select("daily_goal_minutes").eq("user_id", id).single(),
  ]);
  return { completed: count, goal: data!.daily_goal_minutes };
}
