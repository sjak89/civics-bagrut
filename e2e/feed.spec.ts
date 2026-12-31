import { ALL } from "@/features/feed/games/bank";
import type { Page } from "@playwright/test";

import { expectFits } from "./layout";
import { expect, test } from "./student";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const slide = (page: Page, index: number) => page.locator(`[data-index="${index}"]`);

async function startGame(page: Page, game: string) {
  await page.goto(`/feed?g=${game}`);
  await slide(page, 0).getByRole("button", { name: "משחקים" }).click();
  const room = page.getByRole("dialog");
  await room.getByRole("button", { name: "יאללה, מתחילים" }).click();
  return room;
}

test("the feed plays videos and brings a game after two of them", async ({ page }) => {
  await page.goto("/feed?v=rule-of-law-1a");
  await expect(slide(page, 0).getByText("למה לא נותנים לאף אחד את כל הכוח?")).toBeVisible();
  // A browser that keeps the sound for a press gets one.
  await page.mouse.click(195, 300);
  await expect(slide(page, 0).locator(".feed-stage")).toHaveAttribute("data-paused", "false");
  await expectFits(page);

  await slide(page, 0).getByRole("button", { name: "אהבתי" }).click();
  await page.keyboard.press("ArrowDown");
  await expect(slide(page, 1)).toBeInViewport({ ratio: 0.9 });
  // The videos that are far away are not in the page.
  await page.keyboard.press("ArrowDown");
  await expect(slide(page, 2)).toBeInViewport({ ratio: 0.9 });
  await expect(slide(page, 2).getByText("זמן למשחק")).toBeVisible();
  await expect(slide(page, 0).locator(".feed-stage")).toHaveCount(0);

  // What was liked has a list of its own, also after the page was loaded again.
  await page.goto("/feed");
  await page.locator("[data-feed]").getByRole("button", { name: "הכול" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "שאהבתי" }).click();
  await expect(page.locator("[data-index]")).toHaveCount(1);
  await expect(slide(page, 0).getByText("למה לא נותנים לאף אחד את כל הכוח?")).toBeVisible();
});

test("a game is played to its end, and its record stays", async ({ page }) => {
  const room = await startGame(page, "groups");
  const words = room.locator(".groups-word");
  await expect(words).toHaveCount(16);
  const all = await words.allTextContents();
  const board = ALL.boards.find((groups) =>
    groups.every((group) => group.words.every((word) => all.includes(word))),
  )!;
  for (const group of board) {
    for (const word of group.words)
      await room.getByRole("button", { name: word, exact: true }).click();
    await room.getByRole("button", { name: "בדיקה" }).click();
    await expect(room.getByText(group.name)).toBeVisible();
  }
  await expect(room.getByText("שיא חדש!")).toBeVisible();
  await expect(room.getByText("כדאי לזכור לבחינה")).toBeVisible();
  await expect(room.getByRole("button", { name: "עוד פעם" })).toBeInViewport({ ratio: 1 });
  await room.getByRole("button", { name: "לסרטון הבא" }).click();
  await expect(room).toHaveCount(0);
  await expect(slide(page, 1)).toBeInViewport({ ratio: 0.9 });
  await page.goto("/feed?g=groups");
  await expect(slide(page, 0).getByText(/השיא שלך/)).toBeVisible();
});

test("every game opens without an error and is large enough to touch", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 320, height: 568 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/feed?g=snake");
  await page.locator("[data-feed]").getByRole("button", { name: "הכול" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "רק משחקים" }).click();
  await expect(page.locator("[data-index]")).toHaveCount(17);
  for (let index = 0; index < 17; index++) {
    await expect(slide(page, index)).toBeInViewport({ ratio: 0.9 });
    await slide(page, index).getByRole("button", { name: "משחקים" }).click();
    const room = page.getByRole("dialog");
    await room.getByRole("button", { name: "יאללה, מתחילים" }).click();
    await expect(room.locator(".game-area > *").first()).toBeVisible();
    await expect(room.locator(".game-wait")).toHaveCount(0);
    const small = () =>
      room.getByRole("button").evaluateAll((buttons) =>
        buttons
          .map((button) => ({ name: button.textContent, box: button.getBoundingClientRect() }))
          .filter(({ box }) => box.height < 43.5 || box.width < 24 || box.right > innerWidth + 1)
          .map(({ name }) => name),
      );
    // Cards are dealt with a movement, so they are measured when they lie still.
    await expect.poll(small).toEqual([]);
    await room.getByRole("button", { name: "יציאה מהמשחק" }).click();
    await page.keyboard.press("ArrowDown");
  }
  expect(errors).toEqual([]);
});

async function draw(page: Page) {
  const paper = page.locator(".draw-paper canvas");
  const box = (await paper.boundingBox())!;
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, box.y + 180, { steps: 8 });
  await page.mouse.move(box.x + 90, box.y + 240, { steps: 8 });
  await page.mouse.up();
}

test("a drawing is judged by how close it is to the idea", async ({ page }) => {
  const room = await startGame(page, "draw");
  await expect(room.getByRole("button", { name: "סיימתי" })).toBeDisabled();
  await draw(page);
  await room.getByRole("button", { name: "סיימתי" }).click();
  await expect(room.getByText("מאזניים ואדם.")).toBeVisible();
  await expect(room.getByText("אפשר להוסיף גם שר.")).toBeVisible();
  await expect(room.getByLabel("72 מתוך 100")).toBeVisible();
  await room.getByRole("button", { name: "ממשיכים" }).click();
  await expect(room.getByRole("button", { name: "עוד פעם" })).toBeVisible();
});

test("without the judge the students check their drawing themselves", async ({ page }) => {
  await page.route("**/api/feed/drawing", (route) => route.abort());
  const room = await startGame(page, "draw");
  await draw(page);
  await room.getByRole("button", { name: "סיימתי" }).click();
  await expect(room.getByText("סמנו מה רואים בציור שלכם:")).toBeVisible();
  for (const box of await room.getByRole("checkbox").all()) await box.check();
  await room.getByRole("button", { name: /נקודות, ממשיכים/ }).click();
  await expect(room.getByText("מושלם!")).toBeVisible();
});

test("the judge refuses what is not a drawing of a known idea", async ({ page, baseURL }) => {
  const send = (data: unknown) =>
    page.request.post("/api/feed/drawing", { headers: { Origin: baseURL! }, data });
  const image = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  expect((await send({ idea: "שלטון החוק", image: "https://example.com/a.jpg" })).status()).toBe(
    400,
  );
  expect((await send({ idea: "משהו אחר לגמרי", image })).status()).toBe(404);
});
