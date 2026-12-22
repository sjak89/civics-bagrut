import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { createStudent, directClient, openAs, publishableKey, supabaseUrl } from "./support";

const bucket = "study-materials";

test("one student's progress never shows for another", async ({ browser, baseURL }) => {
  const noa = await openAs(browser, baseURL!, "נועה");
  const dan = await openAs(browser, baseURL!, "דן");
  const saved = await noa.context.request.put("/api/lessons/democracy-1/progress", {
    headers: { Origin: baseURL! },
    data: { completed: true },
  });
  expect(saved.status()).toBe(200);

  await noa.page.goto("/learn");
  await expect(noa.page.getByText("1 מתוך 51 שיעורים הושלמו")).toBeVisible();
  await dan.page.goto("/learn");
  await expect(dan.page.getByText("0 מתוך 51 שיעורים הושלמו")).toBeVisible();
  await expect(dan.page.getByRole("banner").getByText("דן")).toBeVisible();

  const direct = await directClient(dan.student.email);
  for (const table of ["users", "profiles", "learning_progress", "study_statistics"]) {
    const { data, error } = await direct.from(table).select();
    expect(error).toBeNull();
    expect(JSON.stringify(data), table).not.toContain(noa.student.id);
  }
  await noa.context.close();
  await dan.context.close();
});

test("files can be read, added and deleted only by their owner", async () => {
  const [noa, dan] = await Promise.all([createStudent("נועה"), createStudent("דן")]);
  const [asNoa, asDan] = await Promise.all([directClient(noa.email), directClient(dan.email)]);
  const guest = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false } });
  const path = `${noa.id}/${randomUUID()}.pdf`;
  const pdf = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });

  expect((await asNoa.storage.from(bucket).upload(path, pdf)).error).toBeNull();
  expect((await asNoa.storage.from(bucket).download(path)).data).not.toBeNull();

  for (const client of [asDan, guest]) {
    const files = client.storage.from(bucket);
    expect((await files.download(path)).data).toBeNull();
    expect((await files.createSignedUrl(path, 60)).data).toBeNull();
    expect((await files.list(noa.id)).data ?? []).toEqual([]);
    expect((await files.upload(`${noa.id}/${randomUUID()}.pdf`, pdf)).error).not.toBeNull();
    expect((await files.remove([path])).data ?? []).toEqual([]);
  }
  expect((await fetch(`${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`)).ok).toBe(false);
  expect((await asNoa.storage.from(bucket).download(path)).data).not.toBeNull();

  const script = new Blob(["<script>"], { type: "text/html" });
  const refused = await asNoa.storage.from(bucket).upload(`${noa.id}/x.html`, script);
  expect(refused.error).not.toBeNull();
  expect((await asNoa.storage.from(bucket).remove([path])).data).toHaveLength(1);
});
