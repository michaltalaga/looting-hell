/** The seconds from one beat to the next: at first, how much shorter each is than the one before, and at the least. */
const PACE = { first: 0.95, quickens: 0.91, least: 0.42 } as const;
const MS = 1000;

/** A heart that beats faster and faster while a fate is awaited. It keeps the player's own time, however fast all else goes. */
export class Heart {
  private readonly beat: () => void;
  private timer = 0;

  constructor(beat: () => void) {
    this.beat = beat;
  }

  start(): void {
    this.stop();
    this.beatEvery(PACE.first);
  }

  stop(): void {
    window.clearTimeout(this.timer);
  }

  private beatEvery(seconds: number): void {
    this.beat();
    this.timer = window.setTimeout(() => this.beatEvery(Math.max(PACE.least, seconds * PACE.quickens)), seconds * MS);
  }
}
