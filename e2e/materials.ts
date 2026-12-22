import path from "node:path";

import { expect, type Page } from "@playwright/test";

export const fixture = (name: string) => path.join("tests/fixtures", name);

export async function upload(
  page: Page,
  files: Parameters<ReturnType<Page["locator"]>["setInputFiles"]>[0],
) {
  await page.goto("/materials");
  await expect(page.getByRole("button", { name: "בחירת קבצים" })).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles(files);
}

export const textFile = (name: string, text: string) => ({
  name,
  mimeType: "text/plain",
  buffer: Buffer.from(text),
});

/** The card of an uploaded document. Every card shows its status, which uploads do not. */
export const card = (page: Page, name: string) =>
  page
    .getByRole("listitem")
    .filter({ has: page.getByText(name, { exact: true }) })
    .filter({ has: page.getByRole("button", { name: `מחיקת ${name}` }) });
