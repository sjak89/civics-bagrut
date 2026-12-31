import type { Bank, Sort } from "./bank";

export interface Item {
  text: string;
  belongs: boolean;
}

/** What belongs to a subject and what does not, one after the other, round after round. */
export class Sorting {
  private sorts: Sort[];
  private items: Item[] = [];
  private size = 1;
  round = -1;

  constructor(
    private bank: Bank,
    readonly rounds: number,
  ) {
    this.sorts = bank.sorts;
    this.nextRound();
  }

  get title() {
    return this.sorts[this.round].title;
  }
  /** Nothing is left to show in this round. */
  get isEmpty() {
    return this.items.length === 0;
  }
  get isLast() {
    return this.round >= this.rounds - 1;
  }
  get share() {
    return (this.round + 1 - this.items.length / this.size) / this.rounds;
  }

  nextRound() {
    this.round++;
    const { belongs, others } = this.sorts[this.round];
    const right = this.bank.mix(belongs).map((text) => ({ text, belongs: true }));
    const wrong = this.bank.mix(others).map((text) => ({ text, belongs: false }));
    // The first two show what the round is about.
    const [first, second, ...left] = right;
    const rest = [...left, ...wrong.slice(0, Math.round(right.length * 0.75))];
    this.items = [first, second, ...this.bank.mix(rest)];
    this.size = this.items.length;
  }

  next() {
    return this.items.shift()!;
  }

  lesson(item: Item) {
    return {
      question: this.title,
      answer: item.belongs ? `${item.text}: שייך` : `${item.text}: לא שייך`,
    };
  }
}
