/*
 * A stand-in for the OpenAI API, for browser tests only. It does no analysis: it copies
 * lines out of the request in the format the app expects, so that the tests can follow a
 * document through upload, storage, processing, retries and the screens.
 * It says nothing about the quality of the real analysis.
 */
import { createServer } from "node:http";

const PICTURE_TEXT = `# שלטון החוק
שלטון החוק הוא העיקרון שלפיו כל האזרחים וכל רשויות השלטון כפופים לחוק באופן שווה.`;

/** Documents with this word fail on their first analysis request. */
const FAIL_ONCE = "כשלחדפעמי";
const failed = new Set();

const answers = {
  page_transcription: (text) => {
    const stored = text.match(/<stored>\n([\s\S]*)\n<\/stored>/)?.[1];
    return { text: stored ?? PICTURE_TEXT, legibility: "clear" };
  },
  study_material_items: (text) => {
    const items = [];
    for (const [, number, title, body] of text.matchAll(
      /<section number="(\d+)"(?: title="(.*?)")?>\n([\s\S]*?)\n<\/section>/g,
    )) {
      for (const line of body.split("\n").filter((value) => value.length >= 40)) {
        items.push({
          section: Number(number),
          kind: line.includes("הוא") ? "definition" : "fact",
          concept: title || "כללי",
          statement: line,
          quote: line,
          chapter_id: "rule-of-law",
          important: true,
        });
      }
    }
    return { items, unclear: [] };
  },
  document_overview: (text) => ({
    title: `תקציר ${text.match(/File name: (.*)/)[1]}`,
    summary: "סיכום של שרת הבדיקות.",
    chapters: [{ title: "פרק ראשון", first_section: 1, last_section: 1 }],
  }),
  concept_matches: () => ({ matches: [] }),
  merged_concepts: (text) => ({
    concepts: [...text.matchAll(/<concept number="(\d+)"[^>]*>\n([\s\S]*?)\n<\/concept>/g)].map(
      ([, number, body]) => {
        const byText = new Map();
        for (const [, fact, statement] of body.matchAll(/^(\d+)\. \[.*?\] (.*)$/gm)) {
          byText.set(statement, [...(byText.get(statement) ?? []), Number(fact)]);
        }
        return {
          concept: Number(number),
          statements: [...byText].map(([value, facts]) => ({ kind: "fact", text: value, facts })),
          conflicts: [],
          additions: ["תוספת של שרת הבדיקות."],
          missing: ["פער של שרת הבדיקות."],
        };
      },
    ),
  }),
};

createServer(async (request, response) => {
  if (request.method !== "POST") return response.end("ok");
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw);
  const text = body.input[0].content[0].text;
  const send = (status, value) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(value));
  };

  const mark = text.match(new RegExp(`${FAIL_ONCE}\\S*`))?.[0];
  if (mark && body.text.format.name === "study_material_items" && !failed.has(mark)) {
    failed.add(mark);
    return send(401, { error: { message: "stand-in failure", type: "invalid_request_error" } });
  }
  send(200, {
    id: "resp_stand_in",
    object: "response",
    created_at: 0,
    status: "completed",
    model: body.model,
    output: [
      {
        id: "msg_stand_in",
        type: "message",
        role: "assistant",
        status: "completed",
        content: [
          {
            type: "output_text",
            text: JSON.stringify(answers[body.text.format.name](text)),
            annotations: [],
          },
        ],
      },
    ],
    parallel_tool_calls: false,
    tools: [],
  });
}).listen(Number(process.argv[2]), "127.0.0.1");
