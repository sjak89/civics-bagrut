import type { Bank, Sort } from "./bank";

export interface Item {
  text: string;
  belongs: boolean;
}

/** What belongs to a subject and what does not, one after the other, round after round. */
export class Sorting {
  private sorts: Sort[];
  private items: Item[] = [];
  round = -1;

  constructor(
    private bank: Bank,
    readonly rounds: number,
    private perRound: number,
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
    return (this.round + 1 - this.items.length / this.perRound) / this.rounds;
  }

  nextRound() {
    this.round++;
    const { belongs, others } = this.sorts[this.round];
    const right = this.fill(belongs, Math.ceil(this.perRound * 0.58), true);
    const wrong = this.fill(others, Math.floor(this.perRound * 0.42), false);
    // The first two show what the round is about.
    const [first, second, ...left] = right;
    this.items = [first, second, ...this.bank.mix([...left, ...wrong])];
  }

  private fill(list: string[], count: number, belongs: boolean): Item[] {
    const items: Item[] = [];
    while (items.length < count)
      items.push(...this.bank.mix(list).map((text) => ({ text, belongs })));
    return items.slice(0, count);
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
