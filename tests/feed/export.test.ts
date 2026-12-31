import { writeFileSync } from "node:fs";

import { it } from "vitest";

import { CLIPS } from "@/features/feed/clips";

/** The tools that draw and record read the scripts from the file that FEED_EXPORT names. */
it.runIf(process.env.FEED_EXPORT)("writes the scripts for the tools", () => {
  writeFileSync(process.env.FEED_EXPORT!, JSON.stringify(CLIPS, null, 1));
});
