/** A sign over the field that is up for a while and gone again by itself: the player looks at the field and may click there meanwhile. */
export class PassingSign {
  private readonly upFor: number;
  /** Has it shown again. */
  private readonly changed: () => void;
  private falling: ReturnType<typeof setTimeout> | null = null;
  private times = 0;

  /** It is up for this many milliseconds, from its coming until it is gone, as its style has it. */
  constructor(upFor: number, changed: () => void) {
    this.upFor = upFor;
    this.changed = changed;
  }

  /** What its style goes by. */
  get state(): "up" | "" {
    return this.falling === null ? "" : "up";
  }

  /** Tells it as it comes up from the time before, so that it comes up anew though that one is still there. */
  get key(): string {
    return `time ${this.times}`;
  }

  show(): void {
    this.forget();
    this.times += 1;
    this.falling = setTimeout(() => this.takeDown(), this.upFor);
    this.changed();
  }

  /** Nothing of it is left on the screen. */
  takeDown(): void {
    if (this.falling === null) return;
    this.forget();
    this.changed();
  }

  dispose(): void {
    this.forget();
  }

  private forget(): void {
    if (this.falling !== null) clearTimeout(this.falling);
    this.falling = null;
  }
}
