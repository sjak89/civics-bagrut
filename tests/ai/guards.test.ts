/*
 * These tests feed hand-written answers into the code that surrounds the AI.
 * They prove that wrong answers are caught. They say nothing about how good
 * the real AI analysis is; that needs a run against Gemini.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { analyzeSections, uncoveredPassages } from "@/server/ai/analyze";
import type { AskAi } from "@/server/ai/client";
import { conceptKey, matchConcepts, mergeConcepts } from "@/server/ai/merge";
import { failureIn, nextQuotaReset, toGeminiSchema } from "@/server/ai/client";
import { letterSimilarity, pagesToSample, readPages } from "@/server/ai/read-page";
import type { SourcePage, SourceSection } from "@/server/ingestion/types";

function answering(...answers: unknown[]) {
  const requests: { text: string }[] = [];
  const ask: AskAi = async (request) => {
    requests.push(request);
    return request.schema.parse(answers[requests.length - 1]);
  };
  return { ask, requests };
}

const page = (number: number, text: string, extra: Partial<SourcePage> = {}): SourcePage => ({
  number,
  label: "page",
  text,
  method: "native",
  vision: "none",
  ...extra,
});

const chapters = [{ id: "rule-of-law", title: "שלטון החוק", description: "" }];

async function readPage(source: SourcePage, images: string[], ask: AskAi) {
  return (await readPages([{ page: source, images }], ask))[0];
}

const transcript = (text: string, legibility = "clear") => ({
  pages: [{ page: 1, text, legibility }],
});

describe("reading a page", () => {
  const layer = "הכנסת מונה 911 חברים, והיא נבחרת בבחירות כלליות וחשאיות.";

  it("takes the digits from the image when the letters match", async () => {
    const { ask } = answering(transcript(layer.replace("911", "120")));
    const result = await readPage(page(1, layer, { vision: "check" }), ["data:"], ask);
    expect(result.page).toMatchObject({ method: "repaired", vision: "none" });
    expect(result.page.text).toContain("120 חברים");
    expect(result.issue).toBeNull();
  });

  it("keeps the file's text and flags the page when the answer is about something else", async () => {
    const { ask } = answering(transcript("טקסט אחר לגמרי שלא מופיע בעמוד"));
    const result = await readPage(page(1, layer, { vision: "check" }), ["data:"], ask);
    expect(result.page.text).toBe(layer);
    expect(result.issue).toContain("לאמת");
  });

  it("flags unreadable scans", async () => {
    const { ask } = answering(transcript("הזכות [לא קריא] לחיים", "partly"));
    const result = await readPage(page(1, "", { vision: "ocr" }), ["data:"], ask);
    expect(result.page.method).toBe("ocr");
    expect(result.issue).toContain("לא קריא");
  });

  it("compares words without digits", () => {
    expect(letterSimilarity("סעיף 12 בחוק", "סעיף 21 בחוק")).toBe(1);
    expect(pagesToSample([1, 2, 3, 4, 5, 6, 7, 8, 9], 5)).toEqual([1, 3, 5, 7, 9]);
  });
});

describe("analysing sections", () => {
  const first = "שלטון החוק קובע שהכול כפופים לחוק, גם רשויות השלטון עצמן, ואיש אינו מעל החוק.";
  const second = "חוק יסוד: כבוד האדם וחירותו התקבל בכנסת בשנת 1992 ומגן על זכויות האדם.";
  const sections: SourceSection[] = [
    { position: 1, title: "שלטון החוק", text: `${first}\n${second}`, pageStart: 4, pageEnd: 5 },
  ];
  const pages = [page(4, first), page(5, second)];
  const item = (statement: string, quote: string) => ({
    section: 1,
    kind: "fact",
    concept: "שלטון החוק",
    statement,
    quote,
    chapter_id: "rule-of-law",
    important: true,
  });

  it("verifies quotes and finds their page", async () => {
    const { ask } = answering(
      {
        items: [
          item("כולם כפופים לחוק.", "הכול כפופים לחוק, גם רשויות השלטון"),
          item("החוק התקבל ב־1992.", "התקבל בכנסת בשנת 1992"),
          item("החוק התקבל ב־1995.", "התקבל בכנסת בשנת 1992"),
          item("הממשלה מתמנה על ידי הנשיא.", "הנשיא ממנה את ראש הממשלה לתפקידו"),
        ],
        unclear: [],
      },
      { items: [], unclear: [] },
    );
    const { facts } = await analyzeSections(sections, pages, chapters, ask);
    expect(facts.map((fact) => [fact.page, fact.verified])).toEqual([
      [4, true],
      [5, true],
      [5, false], // The year was changed.
      [4, false], // The quote does not exist.
    ]);
  });

  it("asks again about passages that nothing covered", async () => {
    const { ask, requests } = answering(
      { items: [item("כולם כפופים לחוק.", "הכול כפופים לחוק, גם רשויות השלטון")], unclear: [] },
      { items: [item("החוק מגן על זכויות.", "ומגן על זכויות האדם")], unclear: [] },
    );
    const { facts } = await analyzeSections(sections, pages, chapters, ask);
    expect(requests[1].text).toContain("1992");
    expect(requests[1].text).not.toContain("כפופים");
    expect(facts).toHaveLength(2);
    expect(uncoveredPassages(first, [first])).toEqual([]);
  });
});

describe("merging", () => {
  it("matches names, following chains and ignoring punctuation", async () => {
    const { ask } = answering({
      matches: [
        { name: "שלטון החוק", same_as: "עקרון שלטון החוק" },
        { name: "חוקה", same_as: "מושג שלא קיים" },
      ],
    });
    const result = await matchConcepts(
      ["שלטון החוק", "חוקה", 'בג"ץ'],
      [
        { id: "1", name: "עקרון שלטון החוק" },
        { id: "2", name: "בג״ץ" },
      ],
      ask,
    );
    expect(Object.fromEntries(result)).toEqual({
      "שלטון החוק": "עקרון שלטון החוק",
      חוקה: "חוקה",
      'בג"ץ': "בג״ץ",
    });
    expect(conceptKey('בג"ץ')).toBe(conceptKey("בג״ץ"));
  });

  it("joins two names that point at each other", async () => {
    const { ask } = answering({
      matches: [
        { name: "א", same_as: "ב" },
        { name: "ב", same_as: "א" },
      ],
    });
    const result = await matchConcepts(["א", "ב"], [], ask);
    expect(new Set(result.values()).size).toBe(1);
  });

  it("puts back facts that a merge dropped, changed or cited wrongly", async () => {
    const fact = (id: string, statement: string) => ({
      id,
      documentId: `doc-${id}`,
      kind: "fact" as const,
      statement,
      quote: statement,
    });
    const facts = [
      fact("a", "בכנסת 120 חברים."),
      fact("b", "הכנסת מונה 120 חברי כנסת."),
      fact("c", "הכנסת נבחרת לארבע שנים."),
      fact("d", "אחוז החסימה הוא 3.25."),
    ];
    const { ask } = answering({
      concepts: [
        {
          concept: 1,
          statements: [
            { kind: "fact", text: "בכנסת 120 חברים.", facts: [1, 2] },
            { kind: "fact", text: "אחוז החסימה הוא 5.", facts: [4] },
            { kind: "fact", text: "משפט בלי מקור.", facts: [9] },
          ],
          conflicts: [{ description: "רק צד אחד", facts: [1] }],
          additions: ["הסבר"],
          missing: [],
        },
      ],
    });
    const [merged] = await mergeConcepts([{ conceptId: "k", name: "הכנסת", facts }], ask);
    expect(merged.statements.map((statement) => [statement.text, statement.factIds])).toEqual([
      ["בכנסת 120 חברים.", ["a", "b"]],
      ["הכנסת נבחרת לארבע שנים.", ["c"]],
      ["אחוז החסימה הוא 3.25.", ["d"]],
    ]);
    expect(merged.conflicts).toEqual([]);
    expect(merged.additions).toEqual(["הסבר"]);
  });
});

describe("the Gemini API", () => {
  it("writes nullable values the way Gemini accepts them", () => {
    const schema = z.object({ id: z.enum(["a", "b"]).nullable(), page: z.number().int() });
    expect(toGeminiSchema(schema)).toMatchObject({
      properties: {
        id: { type: ["string", "null"], enum: ["a", "b", null] },
        page: { type: "integer" },
      },
    });
    expect(JSON.stringify(toGeminiSchema(schema))).not.toMatch(/anyOf|minimum|\$schema/);
  });

  it("tells a full minute from a full day, in both error formats", () => {
    const gateway = (quotaId: string) => [
      {
        error: {
          code: 429,
          status: "RESOURCE_EXHAUSTED",
          details: [{ violations: [{ quotaId }] }, { retryDelay: "33s" }],
        },
      },
    ];
    expect(failureIn(429, gateway("RequestsPerMinute"))).toMatchObject({
      reason: "quota",
      retryAfterMs: 33_000,
    });
    expect(failureIn(429, { error: { code: "rate_limit_exceeded" } })).toMatchObject({
      reason: "quota",
    });
    // The wording that Google used on 2026-12-22 for the daily limit.
    const real = (limit: string, wait: string) => ({
      error: {
        code: "too_many_requests",
        message: `Rate limit exceeded for model gemini-3.8-flash (limit: ${limit} on Free Tier). Please retry in ${wait} or upgrade your tier.`,
      },
    });
    expect(failureIn(429, real("5 requests per minute", "12s"))).toMatchObject({
      reason: "quota",
      retryAfterMs: 12_000,
    });
    for (const day of [
      gateway("RequestsPerDay"),
      { error: { code: "quota_exceeded" } },
      real("20 requests per day", "23h47m13s"),
    ]) {
      expect(failureIn(429, day)).not.toHaveProperty("retryAfterMs");
    }
  });

  it("explains a wrong key and refused content", () => {
    const wrongKey = [{ error: { code: 400, details: [{ reason: "API_KEY_INVALID" }] } }];
    expect(failureIn(400, wrongKey)).toMatchObject({ retry: "manual" });
    expect(failureIn(400, { error: { code: "recitation" } })).toMatchObject({ reason: "blocked" });
    expect(failureIn(503, { error: { code: "service_unavailable" } })).toMatchObject({
      retry: "auto",
    });
    expect(failureIn(200, { status: "completed" })).toBeNull();
  });

  it("knows when the daily quota starts again", () => {
    // 23:00 in California in winter.
    const reset = nextQuotaReset(Date.parse("2026-12-22T07:00:00Z"));
    expect(new Date(reset).toISOString()).toBe("2026-12-22T08:02:00.000Z");
  });
});
