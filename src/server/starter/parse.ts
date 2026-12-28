import type { FactKind } from "@/types/domain";

/** One lesson of the starter material, as it is written in `material/`. */
export interface StarterLesson {
  id: string;
  intro: string;
  concepts: { name: string; statements: { kind: FactKind; text: string }[] }[];
  simple: string[];
  examples: { title: string; text: string }[];
  mistakes: { mistake: string; correction: string }[];
  keyPoints: string[];
  /** The first option is the correct one. */
  quiz: { question: string; options: string[]; explanation: string }[];
  examQuestions: { question: string; criteria: string[]; answer: string }[];
}

const KINDS: Record<string, FactKind> = {
  d: "definition",
  e: "explanation",
  f: "fact",
  x: "example",
};

/**
 * Reads the material. Each line starts with a letter that says what it is:
 * `#` a lesson, `i` its introduction, `c` a concept with its definitions (d), explanations (e),
 * facts (f) and examples (x), `s` simple words, `n` an invented example, `m` a mistake, `k` a key
 * point, `q` a question of the check, and `p` an exam question with its criteria (g) and answer (a).
 */
export function parseMaterial(text: string): StarterLesson[] {
  const lessons: StarterLesson[] = [];
  for (const line of text.split("\n").filter((item) => item.trim())) {
    const [mark, value] = [line[0], line.slice(2).trim()];
    const lesson = lessons.at(-1)!;
    const parts = value.split(" | ");
    const expect = (count: number) => {
      if (parts.length !== count) throw new Error(`Wrong number of parts: ${line}`);
    };
    if (KINDS[mark]) {
      lesson.concepts.at(-1)!.statements.push({ kind: KINDS[mark], text: value });
      continue;
    }
    switch (mark) {
      case "#":
        lessons.push({
          id: value,
          intro: "",
          concepts: [],
          simple: [],
          examples: [],
          mistakes: [],
          keyPoints: [],
          quiz: [],
          examQuestions: [],
        });
        break;
      case "i":
        lesson.intro = value;
        break;
      case "c":
        lesson.concepts.push({ name: value, statements: [] });
        break;
      case "s":
        lesson.simple.push(value);
        break;
      case "n":
        expect(2);
        lesson.examples.push({ title: parts[0], text: parts[1] });
        break;
      case "m":
        expect(2);
        lesson.mistakes.push({ mistake: parts[0], correction: parts[1] });
        break;
      case "k":
        lesson.keyPoints.push(value);
        break;
      case "q":
        expect(6);
        lesson.quiz.push({
          question: parts[0],
          options: parts.slice(1, 5),
          explanation: parts[5],
        });
        break;
      case "p":
        lesson.examQuestions.push({ question: value, criteria: [], answer: "" });
        break;
      case "g":
        lesson.examQuestions.at(-1)!.criteria.push(value);
        break;
      case "a":
        lesson.examQuestions.at(-1)!.answer = value;
        break;
      default:
        throw new Error(`Unknown line: ${line}`);
    }
  }
  return lessons;
}
