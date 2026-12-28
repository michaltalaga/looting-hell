const MS = 1000;

/** Pauses in the telling: they get shorter as it is hurried, and none of them ends once it is given up. */
export class Waits {
  /** How many times as fast as it always is all of it goes. */
  times = 1;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  after(seconds: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        resolve();
      }, (seconds * MS) / this.times);
      this.timers.add(timer);
    });
  }

  giveUp(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
