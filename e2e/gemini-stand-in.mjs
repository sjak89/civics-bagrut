/*
 * A stand-in for the Gemini API, for browser tests only. It does no analysis: it copies
 * lines out of the request in the format the app expects, so that the tests can follow a
 * document through upload, storage, processing, retries and the screens.
 * It says nothing about the quality of the real analysis.
 */
import { createServer } from "node:http";

import { WebSocketServer } from "ws";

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
          in_model_answer: source.body,
          points: 50,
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

/** Full points for an answer with the word "מלאה", and half for "חלקית". */
function examGrade(number, body) {
  const answer = inTag(body, "student_answer");
  const criteria = inTag(body, "criteria").split("\n");
  const met = answer.includes("מלאה") ? "full" : "partial";
  return {
    answer: number,
    criteria: criteria.map((_, index) => ({
      criterion: index + 1,
      evidence: answer,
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
}

/** The answer to give, by a field that only its schema has. */
const beat = (say, more = {}) => ({
  say,
  icon: "idea",
  label: "",
  detail: "",
  other: "",
  actor: 0,
  mood: "calm",
  ...more,
});
const scene = (kind, title, beats, more = {}) => ({
  kind,
  title,
  place: "school",
  actors: [],
  first: "",
  second: "",
  beats,
  ...more,
});

const answers = {
  scenes: (text) => ({
    // Only a film about a topic uses these three.
    refusal: "",
    in_material: !text.includes("Nothing was found."),
    question: {
      question: "על מי החוק חל?",
      options: ["על כולם", "על אף אחד"],
      correct: 1,
      explanation: "החוק חל על כולם.",
    },
    scenes: [
      scene(
        "story",
        "השוטר והשר",
        [
          beat("מאיה רואה ששוטר עוצר מכונית של שר.", { actor: 1, label: "גם שר צריך לעצור?" }),
          beat("השר כועס, אבל החוק חל גם עליו.", { actor: 2, label: "אני שר!", mood: "angry" }),
          beat("אז מה הרעיון כאן? החוק שווה לכולם.", { icon: "scales" }),
        ],
        {
          place: "street",
          actors: [
            { name: "מאיה", look: "girl" },
            { name: "השר", look: "minister" },
            { name: "סמיר", look: "police" },
          ],
        },
      ),
      scene("parts", "ממה זה בנוי?", [
        beat("החלק הראשון הוא האזרחים.", { label: "אזרחים", detail: "כולם כפופים לחוק" }),
        beat("החלק השני הוא הרשויות.", {
          icon: "parliament",
          label: "רשויות",
          detail: "גם השלטון כפוף לחוק",
        }),
      ]),
      // A number that the lesson does not have.
      scene("steps", "סצנה שנפסלת", [
        beat("החוק נחקק בשנת 1234.", { label: "חקיקה" }),
        beat("אחר כך הוא חל.", { label: "תחולה" }),
      ]),
      scene(
        "compare",
        "מה ההבדל?",
        [
          beat("בשלטון החוק החוק מעל השליט.", {
            label: "מי למעלה",
            detail: "החוק",
            other: "השליט",
          }),
        ],
        { first: "שלטון החוק", second: "שלטון יחיד" },
      ),
      scene("mistake", "טעות נפוצה", [
        beat("יש מי שחושבים שהחוק חל רק על אזרחים.", { label: "החוק חל רק על אזרחים" }),
        beat("אבל הוא חל גם על הרשויות.", { label: "החוק חל גם על הרשויות" }),
      ]),
      scene("points", "מה לזכור", [
        beat("זוכרים את ההגדרה.", { icon: "star", label: "הגדרה" }),
        beat("וזוכרים דוגמה.", { icon: "star", label: "דוגמה" }),
      ]),
      // A lesson asks which items each scene explains. The first item is left out.
    ].map((item) => ({ ...item, items: [2, 3, 4, 5, 6, 7, 8] })),
  }),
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
  // Before `summary`, which the report of an examination has too.
  strengths: () => ({
    summary: "סיכום הבחינה של שרת הבדיקות.",
    strengths: ["ההגדרות היו ברורות."],
    weaknesses: ["ההסברים היו קצרים."],
    recommendations: ["כדאי לפתוח בהגדרה."],
    practice: ["לומר הגדרה בקול."],
  }),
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
  is_answer: (text) => {
    const last = text.split("Student: ").at(-1);
    return {
      is_answer: !last.includes("אפשר לחזור"),
      coverage: last.includes("חלקי") ? "partial" : "full",
      follow_up: "תוכלו להרחיב על זה?",
    };
  },
  in_material: (text) => ({
    answer: text.includes("<question>") ? "תשובה לשאלה." : statementsIn(text)[0].text,
    sources: [1],
    in_material: !text.includes("<question>"),
  }),
  answers: (text, { items }) => ({
    answers: [...text.matchAll(/<item number="(\d+)"[^>]*>\n([\s\S]*?)\n<\/item>/g)].map(
      ([, number, item]) => {
        if ("extra" in items.properties) return oralGrade(Number(number), item);
        const isExam = /מלאה|חלקית/.test(inTag(item, "student_answer"));
        return (isExam ? examGrade : gradeItem)(Number(number), item);
      },
    ),
  }),
};

/** Practice and both exams order questions in the same way. Each has its own words for its tests. */
function questions(text) {
  const orders = text.slice(text.indexOf("Orders:"));
  if (orders.includes(", spoken")) return oralQuestions(text);
  return isExamOrder(orders) ? examQuestions(text) : practiceQuestions(text);
}
/** Only the exam adds a note to open and closed questions. */
const isExamOrder = (orders) => /^\d+\. (open|multiple_choice), .*note: /m.test(orders);

/* ---------- The oral exam ---------- */

// One question for every ordered open question, from the statements of its concept.
const oralQuestions = (text) => ({
  open: [...text.slice(text.indexOf("Orders:")).matchAll(/^(\d+)\. open, (.*)$/gm)].map(
    ([, number, order]) => {
      const about = order.match(/about: ([^,]*)/)?.[1] ?? "הנושא";
      const block = text.slice(text.indexOf(`## ${about}`));
      const [, source, statement] = block.match(/^(\d+)\. (.*)$/m);
      return {
        number: Number(number),
        passage: /with a passage/.test(order) ? "העירייה סגרה את הכיכר בפני מפגינים." : null,
        question: `הסבירו את ${about} בשאלת בדיקה ${number}, ${order.match(/difficulty \d, (\w+)/)[1]}.`,
        criteria: [
          { text: "הצגת המושג", kind: "knowledge", points: 60, in_model_answer: statement },
          { text: "הסבר של המושג", kind: "application", points: 40, in_model_answer: statement },
        ],
        model_answer: statement,
        sources: [Number(source)],
      };
    },
  ),
});

// Everything that was answered meets the first criterion in full, and the second in part.
function oralGrade(number, item) {
  const said = inTag(item, "student_answer");
  const evidence = said.split(/\s+/).slice(0, 4).join(" ");
  const count = inTag(item, "criteria").split("\n").length;
  return {
    answer: number,
    criteria: Array.from({ length: count }, (_, index) => ({
      criterion: index + 1,
      evidence,
      met: index === 0 ? "full" : "partial",
      note: index === 0 ? "המושג הוצג." : "חסר הסבר מלא.",
    })),
    mistakes: [],
    irrelevant: [],
    accuracy: 4,
    understanding: 3,
    terminology: 3,
    relevance: 4,
    extra: { clarity: 3 },
    improvements: ["כדאי להוסיף הסבר."],
    feedback: "משוב של שרת הבדיקות.",
  };
}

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

const streamAnswer = (response, text) =>
  streamPieces(response, tutorAnswer(text).split(/(?<=\s)/), text.includes(SLOW) ? 60 : 0);

async function streamPieces(response, pieces, wait) {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (value) =>
    response.write(`event: ${value.event_type}\ndata: ${JSON.stringify(value)}\n\n`);
  for (const word of pieces) {
    if (response.destroyed) return;
    send({ index: 1, delta: { type: "text", text: word }, event_type: "step.delta" });
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
  }
  send({ interaction: { status: "completed" }, event_type: "interaction.completed" });
  response.end("event: done\ndata: [DONE]\n\n");
}

/* ---------- The live examiner ---------- */

/** The locked settings of each token. A token opens one connection. */
const tokens = new Map();
let tokenCount = 0;
/** In an examination with this word in its material, every connection breaks after 4 seconds. */
const UNSTABLE = "חיבורלאיציב";
/** With this word, every connection says after 2 seconds that it ends soon, as real ones do. */
const SHORT = "חיבורמתחלף";
const SPEECH = 0.03;

/** Half a second of a tone, in the format of the Live API. */
const VOICE = Buffer.from(
  Int16Array.from({ length: 12_000 }, (_, i) => Math.sin(i / 12) * 6000).buffer,
).toString("base64");

/**
 * Speaks the protocol of the Live API. It hears real sound: an answer counts only when speech
 * and then silence arrived from the microphone. It does not understand any of it.
 */
function liveExaminer(socket, setup) {
  const send = (value) =>
    socket.readyState === socket.OPEN && socket.send(Buffer.from(JSON.stringify(value)));
  const instructions = setup.systemInstruction.parts[0].text;
  let speechMs = 0;
  let silenceMs = 0;
  let answers = 0;
  // A connection that replaces another one starts by listening.
  let isWaiting = false;
  let skipped = null;

  function say(text) {
    // The real service sometimes writes such remarks among the words.
    const words = [
      "<no speech ",
      "detected> ",
      ...text.split(/(?<=\s)/),
      " <!-- No further ",
      "actions -->",
    ];
    for (const word of words) {
      send({ serverContent: { outputTranscription: { text: word } } });
    }
    send({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: VOICE } }] },
      },
    });
    send({ serverContent: { turnComplete: true } });
    speechMs = silenceMs = 0;
    isWaiting = false;
  }
  function hear() {
    isWaiting = true;
    answers++;
    const words = `זאת תשובה קולית מספר ${answers} על שלטון החוק`;
    send({ serverContent: { interimInputTranscription: { text: "זאת תשובה" } } });
    for (const text of [words.slice(0, 12), words.slice(12)]) {
      send({ serverContent: { inputTranscription: { text } } });
    }
    const coverage = answers % 3 === 2 ? "partial" : "full";
    send({
      toolCall: {
        // Like the real model, it sometimes reports one answer twice.
        functionCalls: Array.from({ length: answers === 3 ? 2 : 1 }, (_, i) => ({
          id: `call-${answers}-${i}`,
          name: "note_answer",
          args: { coverage },
        })),
      },
    });
  }

  send({ setupComplete: {} });
  if (instructions.includes(SHORT)) {
    setTimeout(() => send({ goAway: { timeLeft: "20s" } }), 2000);
    setTimeout(() => socket.close(1001, "stand-in"), 22_000);
  }
  if (instructions.includes(UNSTABLE)) setTimeout(() => socket.close(1011, "stand-in"), 4000);
  socket.on("message", (raw) => {
    const message = JSON.parse(raw);
    const cue = message.clientContent?.turns[0].parts[0].text;
    if (cue === "[start]") {
      say(`שלום. ${instructions.match(/opening question, word for word: "(.*)"/)[1]}`);
    } else if (cue === "[go on]" && skipped) {
      say(skipped);
      skipped = null;
    } else if (cue === "[resume]") {
      say(`ממשיכים. ${instructions.match(/belongs to the current question: "([\s\S]*?)"\n/)[1]}`);
    }
    const result = message.toolResponse?.functionResponses[0].response;
    if (result) {
      const words =
        result.action === "ask"
          ? `תודה. ${result.question}`
          : result.action === "finish"
            ? "תודה, הבחינה הסתיימה."
            : "תוכלו להרחיב?";
      // The real model sometimes ends its turn without a word, until it is asked to go on.
      if (answers === 4) {
        skipped = words;
        send({ serverContent: { turnComplete: true } });
      } else say(words);
    }
    const audio = message.realtimeInput?.audio;
    if (audio && !isWaiting) {
      const bytes = Buffer.from(audio.data, "base64");
      const frame = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
      const level = Math.sqrt(frame.reduce((sum, v) => sum + (v / 32768) ** 2, 0) / frame.length);
      const ms = frame.length / 16;
      if (level > SPEECH) {
        speechMs += ms;
        silenceMs = 0;
      } else silenceMs += ms;
      if (speechMs >= 300 && silenceMs >= 700) hear();
    }
    if (message.realtimeInput?.audioStreamEnd && !isWaiting && speechMs > 0) hear();
  });
}

async function handle(request, response) {
  if (request.method !== "POST") return response.end("ok");
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = JSON.parse(raw);
  if (request.url.endsWith("/auth_tokens")) {
    const name = `auth_tokens/${++tokenCount}`;
    tokens.set(name, body.bidiGenerateContentSetup);
    response.writeHead(200, { "Content-Type": "application/json" });
    return response.end(JSON.stringify({ name }));
  }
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
    if (!body.response_format) return streamAnswer(response, text);
    const answer = JSON.stringify(answers.scenes(text));
    return streamPieces(response, answer.match(/[^]{1,200}/g), 10);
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
  const isExam = !kind || kind === "answers";
  if (examMark && isExam && !failed.has(`${kind} ${examMark}`)) {
    failed.add(`${kind} ${examMark}`);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  const gradeMark = text.match(new RegExp(`${FAIL_GRADE_ONCE}\\S*`))?.[0];
  if (gradeMark && kind === "answers" && !failed.has(gradeMark)) {
    failed.add(gradeMark);
    return send(401, { error: { code: "authentication", message: "stand-in failure" } });
  }
  const value = kind
    ? answers[kind](text, properties[kind])
    : Object.fromEntries(Object.entries(questions(text)).filter(([list]) => list in properties));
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
}

/** The teacher's voice: reads what it gets, and answers a question that it reads or hears. */
function liveTeacher(socket) {
  const send = (value) =>
    socket.readyState === socket.OPEN && socket.send(Buffer.from(JSON.stringify(value)));
  let speechMs = 0;
  function say(text) {
    send({ serverContent: { outputTranscription: { text } } });
    send({
      serverContent: {
        modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: VOICE } }] },
      },
    });
    send({ serverContent: { turnComplete: true } });
  }
  send({ setupComplete: {} });
  socket.on("message", (raw) => {
    const message = JSON.parse(raw);
    const [sign, ...lines] = message.clientContent?.turns[0].parts[0].text.split("\n") ?? [];
    if (sign === "[say]") say(lines.join(" "));
    if (sign === "[question]") say(`תשובה על: ${lines.join(" ")}`);
    const audio = message.realtimeInput?.audio;
    if (audio) speechMs += Buffer.from(audio.data, "base64").length / 32;
    if (message.realtimeInput?.audioStreamEnd && speechMs > 300) {
      send({ serverContent: { inputTranscription: { text: "שאלה שנשמעה" } } });
      say("תשובה לשאלה שנשמעה.");
    }
  });
}

const server = createServer((request, response) =>
  // A request that nothing here answers fails one test, and not every test after it.
  handle(request, response).catch((error) => {
    console.error(error);
    if (!response.headersSent) response.writeHead(500);
    response.end("{}");
  }),
);

const sockets = new WebSocketServer({ server });
sockets.on("connection", (socket, request) => {
  const name = new URL(request.url, "http://x").searchParams.get("access_token");
  const setup = tokens.get(name);
  tokens.delete(name);
  if (!setup || !request.url.includes("BidiGenerateContentConstrained")) {
    return socket.close(1008, "bad token");
  }
  socket.once("message", (raw) => {
    if (JSON.parse(raw).setup?.model !== setup.model) return socket.close(1007, "bad setup");
    if (setup.tools) liveExaminer(socket, setup);
    else liveTeacher(socket);
  });
});
server.listen(Number(process.argv[2]), "127.0.0.1");
