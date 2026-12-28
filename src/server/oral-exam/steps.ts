import { oralExamModes } from "@/features/oral-exam/modes";
import type { OralExamMode, OralExamSkill } from "@/types/domain";

/** What the examiner noted about an answer. It steers the examination, and is not the grade. */
export const COVERAGE = ["full", "partial", "wrong", "none"] as const;
export type Coverage = (typeof COVERAGE)[number];

/** A prepared question, as far as choosing it needs. */
export interface Candidate {
  number: number;
  skill: Exclude<OralExamSkill, "intro">;
  difficulty: number;
  topic: string;
}

export interface Asked {
  /** Null for the opening question. */
  number: number | null;
  /** Null while the question is open. */
  coverage: Coverage | null;
  followUps: number;
}

export type Decision = { type: "clarify" } | { type: "ask"; number: number } | { type: "finish" };

/** The order of a real examination, from what is known by heart to what needs thinking. */
export const SKILLS = [
  "definition",
  "concept",
  "example",
  "comparison",
  "scenario",
  "application",
] as const;
/** A follow-up or another question is not worth starting with less time than this. */
const FOLLOW_UP_SECONDS = 75;
const QUESTION_SECONDS = 50;

/** The kind of each scored question, in order. */
export function stagesOf(count: number) {
  return Array.from({ length: count }, (_, i) => SKILLS[Math.floor((i * SKILLS.length) / count)]);
}

/** The question that an examination starts with. */
export function firstQuestion<T extends Candidate>(mode: OralExamMode, plan: T[]): T {
  const decision = decide({ mode, plan, asked: [], coverage: "full", elapsedSeconds: 0 });
  return plan.find(({ number }) => decision.type === "ask" && number === decision.number)!;
}

/** What the examiner does after an answer to the last asked question. */
export function decide({
  mode,
  plan,
  asked,
  coverage,
  elapsedSeconds,
}: {
  mode: OralExamMode;
  plan: Candidate[];
  asked: Asked[];
  coverage: Coverage;
  elapsedSeconds: number;
}): Decision {
  const config = oralExamModes[mode];
  const secondsLeft = config.maxMinutes * 60 - elapsedSeconds;
  const current = asked.at(-1);
  const scored = asked.filter((question) => question.number !== null);

  // The examiner may only offer to add something. New questions come from real examinations alone.
  if (
    current &&
    current.number !== null &&
    coverage === "partial" &&
    current.followUps < config.followUps &&
    secondsLeft >= FOLLOW_UP_SECONDS
  ) {
    return { type: "clarify" };
  }
  if (scored.length >= config.questions || secondsLeft < QUESTION_SECONDS) {
    return { type: "finish" };
  }

  const used = new Set(scored.map((question) => question.number));
  const topics = new Set(plan.filter(({ number }) => used.has(number)).map(({ topic }) => topic));
  const stage = SKILLS.indexOf(stagesOf(config.questions)[scored.length]);
  const level = levelAfter(asked, coverage);
  const [next] = plan
    .filter(({ number }) => !used.has(number))
    .map((question) => ({
      number: question.number,
      order: [
        Math.abs(SKILLS.indexOf(question.skill) - stage),
        Math.abs(question.difficulty - level),
        topics.has(question.topic) ? 1 : 0,
        question.difficulty,
        question.number,
      ],
    }))
    .sort((a, b) => {
      const index = a.order.findIndex((value, i) => value !== b.order[i]);
      return index < 0 ? 0 : a.order[index] - b.order[index];
    });
  return next ? { type: "ask", number: next.number } : { type: "finish" };
}

/** Good answers lead to harder questions, and wrong ones to easier questions. */
function levelAfter(asked: Asked[], coverage: Coverage) {
  let level = 2;
  asked.forEach((question, index) => {
    if (question.number === null) return;
    const result = index === asked.length - 1 ? coverage : question.coverage;
    if (result === "full") level = Math.min(3, level + 1);
    if (result === "wrong" || result === "none") level = Math.max(1, level - 1);
  });
  return level;
}
