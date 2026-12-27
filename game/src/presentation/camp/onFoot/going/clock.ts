/** So many ways to somebody's place are tried in a second, and before that as many rooms are measured: each takes a few ms, so that is about one for every picture. */
const TRIES_A_SECOND = 60;

/** The time in a camp, in seconds since it was laid out. */
export class Clock {
  now = 0;
  /** How many seconds passed when last some did: about as many will the next time. */
  private lately = 0;

  pass(seconds: number): void {
    this.now += seconds;
    this.lately = seconds;
  }

  /** How much may be tried or measured now, before the picture would stand still meanwhile. */
  get tries(): number {
    return Math.max(1, Math.round(this.lately * TRIES_A_SECOND));
  }

  /** Whether what has to be done by then has to be done now, as the next picture may be too late; never where there is no such moment. */
  isDue(by: number | null): boolean {
    return by !== null && this.now + this.lately >= by;
  }
}
