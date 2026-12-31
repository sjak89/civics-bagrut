import { BOARDS } from "../content/games/boards";
import { DRAWINGS } from "../content/games/drawings";
import { FACTS } from "../content/games/facts";
import { PAIRS } from "../content/games/pairs";
import { QUIZ } from "../content/games/quiz";
import { MISTAKES, RIDDLES } from "../content/games/riddles";
import { SORTS } from "../content/games/sorts";
import { TIMES } from "../content/games/times";
import { WORDS } from "../content/games/words";
import { dice, shuffled } from "../order";

export interface Question {
  chapterId: string;
  question: string;
  answer: string;
  others: string[];
}
export interface Sort {
  chapterId: string;
  title: string;
  belongs: string[];
  others: string[];
}
export interface Fact {
  chapterId: string;
  text: string;
  isTrue: boolean;
  why: string;
}
export interface Pair {
  chapterId: string;
  word: string;
  meaning: string;
}
export interface Riddle {
  chapterId: string;
  answer: string;
  others: string[];
  hints: string[];
}
export interface Mistake {
  chapterId: string;
  before: string;
  wrong: string;
  /** What is written right after the wrong word, such as a comma. */
  tail: string;
  after: string;
  answer: string;
  others: string[];
  why: string;
}
export interface Drawing {
  chapterId: string;
  idea: string;
  task: string;
  shows: string[];
}
export interface Group {
  name: string;
  words: string[];
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
const parts = (line: string) => line.split("|").map((part) => part.trim());
const items = (list: string) => list.split(",").map((item) => item.trim());

export function parseQuiz(text: string): Question[] {
  let chapterId = "";
  return lines(text).flatMap((line) => {
    if (line.startsWith("#")) {
      chapterId = line.slice(1).trim();
      return [];
    }
    const [question, answer, ...others] = parts(line);
    return [{ chapterId, question, answer, others }];
  });
}

export const ALL = {
  questions: parseQuiz(QUIZ),
  sorts: lines(SORTS).map((line): Sort => {
    const [chapterId, title, belongs, others] = parts(line);
    return { chapterId, title, belongs: items(belongs.slice(1)), others: items(others.slice(1)) };
  }),
  facts: lines(FACTS).map((line): Fact => {
    const [chapterId, sign, text, why] = parts(line);
    return { chapterId, isTrue: sign === "+", text, why };
  }),
  pairs: lines(PAIRS).map((line): Pair => {
    const [chapterId, word, meaning] = parts(line);
    return { chapterId, word, meaning };
  }),
  times: lines(TIMES).map((line) => {
    const [year, event, chapterId] = parts(line);
    return { year: Number(year), event, chapterId };
  }),
  riddles: lines(RIDDLES).map((line): Riddle => {
    const [chapterId, answer, others, ...hints] = parts(line);
    return { chapterId, answer, others: items(others), hints };
  }),
  mistakes: lines(MISTAKES).map((line): Mistake => {
    const [chapterId, sentence, answer, others, why] = parts(line);
    // A letter that is joined to the word belongs to every word that may stand there.
    const [, before = "", joined = "", wrong = "", tail = "", after = ""] =
      /^(.*?)([א-ת]?)\[(.+)\]([,.:;!?]*)(.*)$/.exec(sentence) ?? [];
    return {
      chapterId,
      before,
      wrong: joined + wrong,
      tail,
      after,
      answer: joined + answer,
      others: items(others).map((other) => joined + other),
      why,
    };
  }),
  drawings: lines(DRAWINGS).map((line): Drawing => {
    const [chapterId, idea, task, shows] = parts(line);
    return { chapterId, idea, task, shows: items(shows) };
  }),
  words: lines(WORDS).map((line) => {
    const [word, clue] = parts(line);
    return { word, clue };
  }),
  boards: BOARDS.split("---").map((board) =>
    lines(board).map((line): Group => {
      const [name, words] = parts(line);
      return { name, words: items(words) };
    }),
  ),
};

/**
 * What one round of a game asks. The chapters of the videos that were just watched come first,
 * and nothing comes twice before everything was asked.
 */
export class Bank {
  private random: () => number;

  constructor(
    private chapters: string[],
    seed: number,
  ) {
    this.random = dice(seed);
  }

  private first<T extends { chapterId: string }>(list: T[]) {
    const mixed = shuffled(list, this.random);
    const near = mixed.filter((item) => this.chapters.includes(item.chapterId));
    // Half of a round is about the last videos. The rest keeps everything else fresh.
    const far = mixed.filter((item) => !this.chapters.includes(item.chapterId));
    const result: T[] = [];
    while (near.length > 0 || far.length > 0) {
      const next = near.length > 0 && (result.length % 2 === 0 || far.length === 0) ? near : far;
      result.push(next.shift()!);
    }
    return result;
  }

  get questions() {
    return this.first(ALL.questions);
  }
  get sorts() {
    return this.first(ALL.sorts);
  }
  get facts() {
    return this.first(ALL.facts);
  }
  get pairs() {
    return this.first(ALL.pairs);
  }
  get riddles() {
    return this.first(ALL.riddles);
  }
  get mistakes() {
    return this.first(ALL.mistakes);
  }
  get drawings() {
    return this.first(ALL.drawings);
  }
  get times() {
    return shuffled(ALL.times, this.random);
  }
  get words() {
    return shuffled(ALL.words, this.random);
  }
  get board() {
    return shuffled(ALL.boards, this.random)[0];
  }

  mix<T>(list: readonly T[]) {
    return shuffled(list, this.random);
  }

  /** The right answer among some of the wrong ones. */
  options({ answer, others }: { answer: string; others: string[] }, count = 4) {
    return this.mix([answer, ...this.mix(others).slice(0, count - 1)]);
  }
}
