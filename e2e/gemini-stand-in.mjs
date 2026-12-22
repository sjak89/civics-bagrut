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

/** Exams with this word in their material, and gradings with it in an answer, fail once. */
const FAIL_EXAM_ONCE = "בחינהנכשלת";

/** The numbered statements of a lesson request. */
const statementsIn = (text) =>
  [...text.slice(text.indexOf("Statements:")).matchAll(/^(\d+)\. (.*)$/gm)].map(
    ([, number, statement]) => ({ text: statement, sources: [Number(number)] }),
  );

/** Only exams send notes with their orders, and only `examQuestions` words criteria like this. */
const isExamOrder = (text) => /^\d+\. (?:open|multiple_choice), .*, note: /m.test(text);
const isExamGrading = (text) => /<item [\s\S]*רכיב 1 של התשובה/.test(text);

/** One question for every order, about the statement that the order names. */
function examQuestions(text) {
  const [material, orders] = text.split("\nOrders:\n");
  const statements = [];
  let concept = "";
  for (const line of material.split("\n")) {
    if (line.startsWith("## ")) concept = line.slice(3);
    const [, number, body] = line.match(/^(\d+)\. (.*)$/) ?? [];
    if (number) statements.push({ number: Number(number), concept, body });
  }
  const lists = { open: [], multiple_choice: [] };
  for (const [, number, type, rest] of orders.matchAll(/^(\d+)\. (\w+), (.*)$/gm)) {
    const about = rest.match(/about: ([^,]*)/)?.[1];
    const source =
      statements.find((item) => item.concept === about) ??
      statements[Number(number) % statements.length];
    const id = Math.random().toString(36).slice(2, 8);
    const base = {
      number: Number(number),
      question: `שאלה ${id} על ${source.concept}: הציגו והסבירו.`,
      sources: [source.number],
      passage: rest.includes("shares passage")
        ? "קטע משותף לכל השאלות בפרק."
        : rest.includes("with a passage")
          ? `קטע ${id} על אירוע בעיר דמיונית.`
          : null,
    };
    if (type === "open") {
      const roles = rest.match(/fixed criteria: (.*?)(?:, note:|$)/)?.[1].split("; ") ?? ["a", "b"];
      lists.open.push({
        ...base,
        criteria: roles.map((_, index) => ({
          text: `רכיב ${index + 1} של התשובה`,
          kind: "knowledge",
          points: 50,
          in_model_answer: source.body,
        })),
        model_answer: source.body,
      });
    } else {
      lists.multiple_choice.push({
        ...base,
        options: [source.body, "מסיח ראשון", "מסיח שני", "מסיח שלישי"],
        correct_option: 1,
        explanation: `הסבר: ${source.body}`,
      });
    }
  }
  return lists;
}

/** Full points for an answer with the word "מלאה", half for "חלקית", and none for others. */
const examGrades = (text) => ({
  answers: [...text.matchAll(/<item number="(\d+)"[^>]*>([\s\S]*?)<\/item>/g)].map(
    ([, number, body]) => {
      const answer = body.match(/<student_answer>\n([\s\S]*?)\n<\/student_answer>/)[1];
      const criteria = body.match(/<criteria>\n([\s\S]*?)\n<\/criteria>/)[1].split("\n");
      const met = answer.includes("מלאה") ? "full" : answer.includes("חלקית") ? "partial" : "none";
      return {
        answer: Number(number),
        criteria: criteria.map((_, index) => ({
          criterion: index + 1,
          evidence: met === "none" ? "" : answer,
          met,
          note: met === "full" ? "הופיע בתשובה." : "חסר פירוט.",
        })),
        mistakes: [],
        irrelevant: [],
        accuracy: 4,
        understanding: 4,
        terminology: 4,
        relevance: 4,
        improvements: ["להוסיף דוגמה."],
        feedback: "משוב של שרת הבדיקות.",
      };
    },
  ),
});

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
          kind: /הוא|^[^:.]{3,40}: /.test(line) ? "definition" : "fact",
          // A line such as "פלורליזם: ההכרה ב..." is a concept of its own.
          concept: line.match(/^([^:.]{3,40}): /)?.[1] ?? (title || "כללי"),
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
        for (const [, fact, kind, value] of body.matchAll(
          /^(\d+)\. \[document \d+, (\w+)\] (.*)$/gm,
        )) {
          byText.set(value, { kind, facts: [...(byText.get(value)?.facts ?? []), Number(fact)] });
        }
        return {
          concept: Number(number),
          statements: [...byText].map(([value, rest]) => ({ text: value, ...rest })),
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
  answers: (text) => ({
    answers: [...text.matchAll(/<item number="(\d+)"[^>]*>\n([\s\S]*?)\n<\/item>/g)].map(
      ([, number, item]) => gradeItem(Number(number), item),
    ),
  }),
};

/* ---------- Practice ---------- */

const inTag = (text, tag) => text.match(new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`))[1];

/** An answer with this word is not graded the first time. */
const FAIL_GRADE_ONCE = "בדיקהנכשלת";
/** What an answer has to say. Real grading understands other words too. */
const EXAMPLE = "לדוגמה";

/** Full points for words of the model answer, partial ones for any example. */
function gradeItem(number, item) {
  const answer = inTag(item, "student_answer");
  const model = inTag(item, "model_answer");
  const known = answer.split("\n").find((line) => line.length > 10 && model.includes(line));
  const example = answer.split("\n").find((line) => line.includes(EXAMPLE));
  const wrong = answer.split("\n").find((line) => line.includes("תמיד"));
  const others = inTag(item, "criteria").split("\n").slice(2);
  return {
    answer: number,
    criteria: [
      {
        criterion: 1,
        evidence: known ?? "",
        met: known ? "full" : "none",
        note: known ? "המושג הוצג." : "חסרה הצגה של המושג.",
      },
      {
        criterion: 2,
        evidence: example ?? "",
        met: example ? "partial" : "none",
        note: "חסר קישור בין הדוגמה למושג.",
      },
      ...others.map((_, index) => ({
        criterion: index + 3,
        evidence: "",
        met: "none",
        note: "חסר.",
      })),
    ],
    mistakes: wrong ? [{ quote: wrong, correction: "זה לא נכון תמיד." }] : [],
    irrelevant: [],
    accuracy: wrong ? 2 : 4,
    understanding: 4,
    terminology: 4,
    relevance: 4,
    improvements: ["כדאי להוסיף קישור למושג."],
    feedback: "משוב של שרת הבדיקות.",
  };
}

let written = 0;
/** Words that no other question has, because the app refuses the same question twice. */
const unique = () => [...String(++written)].map((digit) => "אבגדהוזחטי"[digit]).join("") + "קצ";

function practiceQuestions(text) {
  const concepts = [];
  for (const line of text.slice(text.indexOf("Statements:"), text.indexOf("Orders:")).split("\n")) {
    if (line.startsWith("## ")) concepts.push({ name: line.slice(3) });
    const [, number, statement] = line.match(/^(\d+)\. (.*)$/) ?? [];
    if (number) Object.assign(concepts.at(-1), { source: Number(number), statement });
  }
  const lists = { multiple_choice: [], open: [], fill_blank: [], matching: [] };
  for (const [, order, type, details] of text
    .slice(text.indexOf("Orders:"))
    .matchAll(/^(\d+)\. (\w+), (.*)$/gm)) {
    const about = details.match(/about: ([^,]+)/)?.[1];
    const { name, statement, source } =
      concepts.find((concept) => concept.name === about) ?? concepts[0];
    const number = Number(order);
    const sources = [source];
    const passage = details.includes("with a passage") ? `אירוע לדוגמה ${unique()}.` : null;
    if (type === "multiple_choice") {
      lists[type].push({
        number,
        passage,
        question: `איזה מושג מתואר כאן? ${unique()}`,
        options: [name, "מושג שונה", "מושג נוסף", "מושג רחוק"],
        correct_option: 1,
        explanation: statement,
        sources,
      });
    } else if (type === "open") {
      lists[type].push({
        number,
        passage,
        question: `הציגו את המושג ${name}, והביאו דוגמה. ${unique()}`,
        criteria: [
          { text: "הצגת המושג", kind: "knowledge", points: 60, in_model_answer: statement },
          { text: "קישור לדוגמה", kind: "application", points: 40, in_model_answer: statement },
        ],
        model_answer: statement,
        sources,
      });
    } else if (type === "fill_blank") {
      lists[type].push({
        number,
        sentence: `${statement.replace(name, "____")} ${unique()}`,
        answer: name,
        other_answers: [],
        explanation: "הסבר של שרת הבדיקות.",
        sources,
      });
    } else {
      lists[type].push({
        number,
        pairs: concepts.slice(0, 4).map((concept) => ({
          term: concept.name,
          definition: concept.statement.replace(/^[^:]*: /, ""),
          sources: [concept.source],
        })),
      });
    }
  }
  return lists;
}

/* ---------- The tutor ---------- */

/** Texts with the same words get close vectors. Real embeddings compare meanings. */
function vectorOf(text) {
  const values = new Array(768).fill(0);
  for (const word of text.replace(/^.*?(?:query|text): /s, "").match(/[\u05d0-\u05ea]{3,}/g) ??
    []) {
    let hash = 7;
    for (const letter of word) hash = (hash * 31 + letter.codePointAt(0)) % 767;
    values[hash + 1] += 1;
  }
  const length = Math.hypot(...values) || 1;
  // Like the real model, texts with nothing in common still get a similarity of about 0.55.
  return [1.1, ...values.slice(1).map((value) => value / length)];
}

/** A conversation with this word fails once, and a slow one is written word by word. */
const FAIL_TUTOR_ONCE = "מורהנכשל";
const SLOW = "לאטלאט";

function tutorAnswer(text) {
  const message = text.match(/<new_message>\n([\s\S]*?)\n<\/new_message>/)[1];
  const first = text.match(/^\[1\] (.*)$/m)?.[1];
  const title = text.includes("This is the first message") ? "@כותרת שיחה לדוגמה\n" : "";
  if (text.includes("Ask the student exactly one question")) {
    return `${title}@שאלה\nאיזה עיקרון מתואר כאן?\n@תוספת\nהתשובה הסודית.`;
  }
  if (text.includes("Your last question is still open"))
    return "@שיחה\nניסיון טוב.\n@רמז\nכדאי לחשוב על החוק.";
  if (message.includes(SLOW)) return `${title}@תוספת\n${"עוד משפט אחד לאט. ".repeat(60)}`;
  if (!first) return `${title}@חסר\nזה לא מופיע בחומרים שלך.\n@תוספת\nהסבר כללי של המורה.`;
  return `${title}@חומר\n${first} [1] הכנסת הוקמה בשנת 1949 [1].\n\n@תוספת\n**דוגמה** של שרת הבדיקות.`;
}

async function streamAnswer(response, text) {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (value) =>
    response.write(`event: ${value.event_type}\ndata: ${JSON.stringify(value)}\n\n`);
  const slow = text.includes(SLOW);
  for (const word of tutorAnswer(text).split(/(?<=\s)/)) {
    if (response.destroyed) return;
    send({ index: 1, delta: { type: "text", text: word }, event_type: "step.delta" });
    if (slow) await new Promise((resolve) => setTimeout(resolve, 60));
  }
  send({ interaction: { status: "completed" }, event_type: "interaction.completed" });
  response.end("event: done\ndata: [DONE]\n\n");
}

createServer(async (request, response) => {
  if (request.method !== "POST") return response.end("ok");
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw);
  if (request.url.endsWith(":batchEmbedContents")) {
    response.writeHead(200, { "Content-Type": "application/json" });
    const embeddings = body.requests.map(({ content }) => ({
      values: vectorOf(content.parts[0].text),
    }));
    return response.end(JSON.stringify({ embeddings }));
  }
  const text = body.input[0].text;
  if (body.stream) {
    const tutorMark = text.match(new RegExp(`${FAIL_TUTOR_ONCE}\\S*`))?.[0];
    if (tutorMark && !failed.has(tutorMark)) {
      failed.add(tutorMark);
      response.writeHead(401, { "Content-Type": "application/json" });
      return response.end(JSON.stringify({ error: { code: "authentication", message: "x" } }));
    }
    return streamAnswer(response, text);
  }
  const { properties } = body.response_format.schema;
  const kind = Object.keys(answers).find((key) => key in properties);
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
  const examMark = text.match(new RegExp(`${FAIL_EXAM_ONCE}\\S*`))?.[0];
  const isExam = isExamOrder(text) || isExamGrading(text);
  const step = isExamOrder(text) ? "write" : "grade";
  if (examMark && isExam && !failed.has(`${step} ${examMark}`)) {
    failed.add(`${step} ${examMark}`);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  const gradeMark = text.match(new RegExp(`${FAIL_GRADE_ONCE}\\S*`))?.[0];
  if (gradeMark && kind === "answers" && !failed.has(gradeMark)) {
    failed.add(gradeMark);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  const value = isExamOrder(text)
    ? examQuestions(text)
    : kind
      ? isExamGrading(text)
        ? examGrades(text)
        : answers[kind](text)
      : Object.fromEntries(
          Object.entries(practiceQuestions(text)).filter(([list]) => list in properties),
        );
  send(200, {
    object: "interaction",
    status: "completed",
    model: body.model,
    steps: [
      {
        type: "model_output",
        content: [{ type: "text", text: JSON.stringify(value) }],
      },
    ],
  });
}).listen(Number(process.argv[2]), "127.0.0.1");
