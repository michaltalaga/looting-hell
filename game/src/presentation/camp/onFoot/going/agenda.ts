/** Something that is to happen at a moment. */
interface Entry {
  readonly at: number;
  readonly happens: () => void;
}

/** What is still to happen, each at a moment of its own. */
export class Agenda {
  private entries: readonly Entry[] = [];

  /** Has something happen then. */
  put(at: number, happens: () => void): void {
    this.entries = [...this.entries, { at, happens }].toSorted((one, other) => one.at - other.at);
  }

  /** Has all of it happen whose moment has come by now, one after another. */
  pass(now: number): void {
    const due = this.entries.filter(({ at }) => at <= now);
    if (due.length === 0) return;
    this.entries = this.entries.filter(({ at }) => at > now);
    for (const { happens } of due) happens();
  }

  /** Whether nothing more is to happen. */
  get isDone(): boolean {
    return this.entries.length === 0;
  }

  /** None of it happens any more. */
  clear(): void {
    this.entries = [];
  }
}
