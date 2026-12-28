import { expect, test } from "./student";
import { admin } from "./support";

test("the starter material fills an empty account, once", async ({ page, student }) => {
  await page.goto("/materials");
  await page.getByRole("button", { name: "הוספת הסיכום" }).click();
  await expect(page.getByText("סיכום מוכן לבגרות, שנכתב על ידי AI")).toBeVisible();
  await expect(page.getByRole("button", { name: "הוספת הסיכום" })).toHaveCount(0);

  // Every lesson can be read, and none of them waits for the AI.
  await page.goto("/learn");
  await expect(page.getByText("אין עדיין חומר שלך")).toHaveCount(0);
  const { data: lessons } = await admin
    .from("lesson_contents")
    .select("status, source_key, is_starter")
    .eq("user_id", student.id);
  expect(lessons).toHaveLength(51);
  expect(lessons!.every((row) => row.status === "ready" && row.source_key && row.is_starter)).toBe(
    true,
  );
  await page.goto("/learn/democracy/democracy-6");
  await expect(page.getByText("התפיסה הליברלית").first()).toBeAttached();

  // A second request adds nothing.
  await page.request.post("/api/materials/starter", {
    headers: { Origin: new URL(page.url()).origin },
    data: {},
  });
  const { count } = await admin
    .from("uploaded_documents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", student.id);
  expect(count).toBe(1);

  // The first cards can be practised at once, before any other round.
  await page.goto("/practice");
  await page.getByRole("button", { name: /כרטיסיות להיום/ }).click();
  await expect(page.getByRole("main").getByText("1 מתוך 10")).toBeVisible();

  // Practice comes from the questions that are already there.
  const round = await page.request.post("/api/practice/rounds", {
    headers: { Origin: new URL(page.url()).origin },
    data: { mode: "mixed", focus: "all", difficulty: null, count: 10 },
  });
  expect(round.ok()).toBe(true);
  const { data: usage } = await admin.from("ai_usage").select("kind").eq("user_id", student.id);
  expect(usage).toEqual([]);
});

test("the starter material leaves a student's own lesson as it is", async ({ page, student }) => {
  const { data: concept } = await admin
    .from("knowledge_concepts")
    .insert({ user_id: student.id, name: "פלורליזם שלי", name_key: "פלורליזם שלי" })
    .select("id")
    .single();
  await admin
    .from("lesson_concepts")
    .insert({ user_id: student.id, concept_id: concept!.id, lesson_id: "democracy-3" });
  await page.goto("/materials");
  await page.getByRole("button", { name: "הוספת הסיכום" }).click();
  await expect(page.getByText("סיכום מוכן לבגרות, שנכתב על ידי AI")).toBeVisible();
  const { data: rows } = await admin
    .from("lesson_contents")
    .select("lesson_id")
    .eq("user_id", student.id);
  expect(rows).toHaveLength(50);
  expect(rows!.map((row) => row.lesson_id)).not.toContain("democracy-3");
});
