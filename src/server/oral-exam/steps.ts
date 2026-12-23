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

export type Decision =
  { type: "clarify" } | { type: "deepen" } | { type: "ask"; number: number } | { type: "finish" };

/** The order of a real examination, from what is known by heart to what needs thinking. */
const STAGES: Candidate["skill"][] = [
  "definition",
  "concept",
  "example",
  "comparison",
  "scenario",
  "application",
];
/** A follow-up or another question is not worth starting with less time than this. */
const FOLLOW_UP_SECONDS = 75;
const QUESTION_SECONDS = 50;
/** One in this many full answers gets a harder follow-up. */
const DEEPEN_EVERY = 3;

/** The kind of each scored question, in order. */
export function stagesOf(count: number) {
  return Array.from({ length: count }, (_, i) => STAGES[Math.floor((i * STAGES.length) / count)]);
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
  const current = asked.at(-1)!;
  const scored = asked.filter((question) => question.number !== null);

  if (current.number !== null && secondsLeft >= FOLLOW_UP_SECONDS) {
    if (coverage === "partial" && current.followUps < config.followUps) return { type: "clarify" };
    if (coverage === "full" && current.followUps === 0 && scored.length % DEEPEN_EVERY === 0) {
      return { type: "deepen" };
    }
  }
  if (scored.length >= config.questions || secondsLeft < QUESTION_SECONDS) {
    return { type: "finish" };
  }

  const used = new Set(scored.map((question) => question.number));
  const topics = new Set(plan.filter(({ number }) => used.has(number)).map(({ topic }) => topic));
  const stage = STAGES.indexOf(stagesOf(config.questions)[scored.length]);
  const level = levelAfter(asked, coverage);
  const [next] = plan
    .filter(({ number }) => !used.has(number))
    .map((question) => ({
      number: question.number,
      order: [
        Math.abs(STAGES.indexOf(question.skill) - stage),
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
