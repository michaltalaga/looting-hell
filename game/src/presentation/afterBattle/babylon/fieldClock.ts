/** The time on the field, which may go faster than the player's own, and what waits for a moment of it. */
export class FieldClock {
  /** How many times as fast as the player's own time it goes. */
  times = 1;
  private time = 0;
  private waiting: readonly { readonly at: number; readonly happen: () => void }[] = [];

  /** Seconds since everybody was lined up. */
  get now(): number {
    return this.time;
  }

  /** Resolves so many seconds from now. */
  after(seconds: number): Promise<void> {
    return new Promise((resolve) => {
      this.waiting = [...this.waiting, { at: this.time + seconds, happen: resolve }];
    });
  }

  /** So much of the player's time has gone by; says how much that was here. */
  pass(seconds: number): number {
    const passed = seconds * this.times;
    this.time += passed;
    this.wake(({ at }) => at <= this.time);
    return passed;
  }

  /** Whatever waits, waits no longer. */
  finish(): void {
    this.wake(() => true);
  }

  private wake(isDue: (each: { readonly at: number }) => boolean): void {
    const due = this.waiting.filter(isDue);
    this.waiting = this.waiting.filter((each) => !due.includes(each));
    for (const { happen } of due.toSorted((a, b) => a.at - b.at)) happen();
  }
}
