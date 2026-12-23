/*
 * A stand-in for the Gemini API, for browser tests only. It does no analysis: it copies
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

/** Lessons with this word in their material fail once, as if the key was wrong. */
const FAIL_LESSON_ONCE = "שיעורנכשל";

/** The numbered statements of a lesson request. */
const statementsIn = (text) =>
  [...text.slice(text.indexOf("Statements:")).matchAll(/^(\d+)\. (.*)$/gm)].map(
    ([, number, statement]) => ({ text: statement, sources: [Number(number)] }),
  );

/** The answer to give, by a field that only its schema has. */
const answers = {
  pages: (text) => ({
    pages: [...text.matchAll(/^Page (\d+): .*(?:\n<stored>\n([\s\S]*?)\n<\/stored>)?/gm)].map(
      ([, page, stored]) => ({
        page: Number(page),
        text: stored ?? PICTURE_TEXT,
        legibility: "clear",
      }),
    ),
  }),
  items: (text) => {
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
  summary: (text) => ({
    title: `תקציר ${text.match(/File name: (.*)/)[1]}`,
    summary: "סיכום של שרת הבדיקות.",
    chapters: [{ title: "פרק ראשון", first_section: 1, last_section: 1 }],
  }),
  matches: () => ({ matches: [] }),
  concepts: (text) => ({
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
  // Puts every concept in the lesson on the rule of law, except one with its own chapter.
  placements: (text) => ({
    placements: [...text.slice(text.indexOf("Concepts:")).matchAll(/^(\d+)\. (.*)$/gm)].map(
      ([, concept, name]) => {
        const lesson = Number(text.match(/Lesson (\d+): עקרון שלטון החוק/)[1]);
        const own = name.startsWith("נושא חדש");
        return {
          concept: Number(concept),
          lesson: own ? null : lesson,
          new_lesson_title: own ? "שיעור חדש מהקובץ" : null,
          chapter: null,
          new_chapter_title: own ? "פרק חדש מהקובץ" : null,
        };
      },
    ),
  }),
  intro: (text) => {
    const statements = statementsIn(text);
    return {
      intro: "פתיחה של שרת הבדיקות.",
      sections: [{ title: "הסבר של שרת הבדיקות", paragraphs: statements }],
      definitions: [{ term: "מושג לדוגמה", ...statements[0] }],
      visual: {
        kind: "steps",
        title: "תרשים של שרת הבדיקות",
        items: ["ראשון", "שני", "שלישי"].map((label) => ({ label, detail: "שלב לדוגמה." })),
        sources: [],
      },
    };
  },
  simple: (text) => {
    const [first] = statementsIn(text);
    return {
      simple: [first],
      examples: [{ title: "דוגמה", text: "דוגמה של שרת הבדיקות.", invented: true, sources: [] }],
      connections: [{ concept: "פלורליזם", text: "קשר של שרת הבדיקות.", sources: [] }],
      mistakes: [{ mistake: "טעות לדוגמה", correction: "תיקון לדוגמה.", sources: [] }],
      distinctions: [
        {
          first: "מושג א",
          second: "מושג ב",
          rows: [{ aspect: "היבט", first: "צד ראשון", second: "צד שני" }],
          summary: "ההבדל לפי שרת הבדיקות.",
          sources: [],
        },
      ],
      exam_questions: [
        { question: "הציגו את המושג.", criteria: ["הצגה"], answer: "תשובה.", sources: [1] },
      ],
      key_points: [first],
      quiz: ["ראשונה", "שנייה"].map((name) => ({
        question: `שאלה ${name}`,
        options: ["נכון", "שגוי", "לא קשור", "חסר"],
        correct_option: 1,
        explanation: "הסבר לתשובה.",
        sources: [1],
      })),
      gaps: ["פער בשיעור של שרת הבדיקות."],
    };
  },
  corrections: () => ({ corrections: [] }),
  in_material: (text) => ({
    answer: text.includes("<question>") ? "תשובה לשאלה." : statementsIn(text)[0].text,
    sources: [1],
    in_material: !text.includes("<question>"),
  }),
};

createServer(async (request, response) => {
  if (request.method !== "POST") return response.end("ok");
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw);
  const text = body.input[0].text;
  const kind = Object.keys(answers).find((key) => key in body.response_format.schema.properties);
  const send = (status, value) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(value));
  };

  const mark = text.match(new RegExp(`${FAIL_ONCE}\\S*`))?.[0];
  if (mark && kind === "items" && !failed.has(mark)) {
    failed.add(mark);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  const lessonMark = text.match(new RegExp(`${FAIL_LESSON_ONCE}\\S*`))?.[0];
  if (lessonMark && kind === "simple" && !failed.has(lessonMark)) {
    failed.add(lessonMark);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  send(200, {
    object: "interaction",
    status: "completed",
    model: body.model,
    steps: [
      {
        type: "model_output",
        content: [{ type: "text", text: JSON.stringify(answers[kind](text)) }],
      },
    ],
  });
}).listen(Number(process.argv[2]), "127.0.0.1");
