import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { expect, type APIRequestContext, type Browser, type Page } from "@playwright/test";

/*
 * Tests run against the local Supabase stack only. The secret key below is the local
 * one that the CLI prints; it creates confirmed students quickly.
 */
const stack = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
) as { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string };
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(stack.API_URL)) {
  throw new Error("The tests create and delete users, so they only run against a local Supabase.");
}

export const supabaseUrl = stack.API_URL;
export const publishableKey = stack.PUBLISHABLE_KEY;
export const admin = createClient(stack.API_URL, stack.SECRET_KEY, {
  auth: { persistSession: false },
});
export const mailpitUrl = "http://127.0.0.1:54324";
export const password = "Sod-Kamus-2026";

export interface Student {
  id: string;
  email: string;
  name: string;
}

export function newEmail() {
  return `student-${randomUUID().slice(0, 8)}@example.com`;
}

export async function createStudent(name = "נועה"): Promise<Student> {
  const email = newEmail();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) throw error;
  return { id: data.user.id, email, name };
}

/** Signs in through the app's own API; the cookies stay in the given context. */
export async function signIn(request: APIRequestContext, student: Student, baseURL: string) {
  const response = await request.post("/api/auth/login", {
    headers: { Origin: baseURL },
    data: { email: student.email, password },
  });
  expect(response.status()).toBe(200);
}

/** A page in its own browser context, signed in as a new student. */
export async function openAs(browser: Browser, baseURL: string, name?: string) {
  const student = await createStudent(name);
  const context = await browser.newContext({ baseURL });
  await signIn(context.request, student, baseURL);
  return { student, context, page: await context.newPage() };
}

/** Waits for an email to this address and returns its link, pointed at the test server. */
export async function linkFromEmail(email: string, subject: string, baseURL: string) {
  let link = "";
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:${email} subject:"${subject}"`);
        const found = await (await fetch(`${mailpitUrl}/api/v1/search?query=${query}`)).json();
        if (!found.messages?.length) return "";
        const id = found.messages[0].ID;
        const message = await (await fetch(`${mailpitUrl}/api/v1/message/${id}`)).json();
        link = message.HTML.match(/href="([^"]+)"/)?.[1].replaceAll("&amp;", "&") ?? "";
        return link;
      },
      { timeout: 15_000 },
    )
    .not.toBe("");
  const url = new URL(link);
  return baseURL + url.pathname + url.search;
}

export async function fillLogin(page: Page, email: string, secret: string) {
  await page.getByRole("textbox", { name: "מייל" }).fill(email);
  await page.getByLabel("סיסמה", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "כניסה" }).click();
}

/** What an attacker can do: the public key plus their own valid login. */
export async function directClient(email: string) {
  const client = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false } });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}
