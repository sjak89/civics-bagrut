import { test } from "@playwright/test";

import { createStudent, signIn } from "./support";

/** One shared student for the layout tests, which only read. */
test("sign in the shared student", async ({ context, baseURL }) => {
  await signIn(context.request, await createStudent(), baseURL!);
  await context.storageState({ path: "e2e/.auth/student.json" });
});
