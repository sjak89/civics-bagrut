import { test as base, expect } from "@playwright/test";

import { createStudent, signIn, type Student } from "./support";

/** Every test gets its own new student, already signed in. */
export const test = base.extend<{ student: Student }>({
  student: [
    async ({ context, baseURL }, use) => {
      const student = await createStudent();
      await signIn(context.request, student, baseURL!);
      await use(student);
    },
    { auto: true },
  ],
});
export { expect };
