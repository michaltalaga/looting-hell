/** A name on The Undertaker's page. */
export interface Entry {
  readonly id: string;
  readonly isCrossedOut: boolean;
}

/** What he has to put right on his page: somebody goes after all who isn't on it, or somebody on it doesn't. */
export interface Correction {
  readonly id: string;
  readonly by: "writing" | "crossing out";
}

/** The Undertaker's page: whom he has measured, in the order he wrote them down, those who stay after all crossed out. */
export class DeathList {
  private readonly measured = new Set<string>();
  private written: readonly Entry[] = [];

  get entries(): readonly Entry[] {
    return this.written;
  }

  /** What of those he has measured isn't as it should be, now that these go. */
  toCorrect(going: readonly string[]): Correction | null {
    const wrong = this.written.find(({ id, isCrossedOut }) => !isCrossedOut && !going.includes(id));
    if (wrong) return { id: wrong.id, by: "crossing out" };
    const missing = going.find((id) => this.measured.has(id) && !this.isOnIt(id));
    return missing === undefined ? null : { id: missing, by: "writing" };
  }

  /** Those who go and have yet to be measured. */
  toMeasure(going: readonly string[]): readonly string[] {
    return going.filter((id) => !this.measured.has(id));
  }

  /** He knows how long somebody is by now. */
  measures(id: string): void {
    this.measured.add(id);
  }

  /** Somebody stands on it under all the others; whoever was crossed out before is so only once. */
  write(id: string): void {
    if (this.isOnIt(id)) return;
    const before = this.written.findLastIndex((entry) => entry.id === id);
    this.written = [...this.written.filter((entry, index) => entry.id !== id || index === before), { id, isCrossedOut: false }];
  }

  crossOut(id: string): void {
    this.written = this.written.map((entry) => (entry.id === id ? { id, isCrossedOut: true } : entry));
  }

  /** Has it all as it should be at once, now that these go. */
  bringUpToDate(going: readonly string[]): void {
    for (const id of going) this.measures(id);
    for (let wrong = this.toCorrect(going); wrong; wrong = this.toCorrect(going)) {
      if (wrong.by === "writing") this.write(wrong.id);
      else this.crossOut(wrong.id);
    }
  }

  private isOnIt(id: string): boolean {
    return this.written.some((entry) => entry.id === id && !entry.isCrossedOut);
  }
}
