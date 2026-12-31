/** Work that stops wherever it may be left for later, and comes to something in the end. */
export type Steps<Result> = Generator<void, Result>;

/** What such work comes to, all of it done now. */
export function atOnce<Result>(steps: Steps<Result>): Result {
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** What the browser's own record of a page's timings calls such work, for its performance tools and the performance check. */
const TIMED_AS = "made ready";

/** How much of each frame the work may take: a share of the time since it last stopped, as a machine that draws slowly gets few frames, but at least so many ms. */
export interface Pace {
  readonly leastMs: number;
  readonly share: number;
}

/** Beside a picture that moves. */
export const ASIDE: Pace = { leastMs: 4, share: 1 / 3 };
/** While somebody who should be in the picture waits for it, or nothing is shown yet. */
export const IN_A_HURRY: Pace = { leastMs: 25, share: 1 };

/** Whose turn it is among the work there is, by name: some before all else, some only once nothing else is left; the rest as it came. */
export interface Turns {
  readonly first?: ReadonlySet<string>;
  readonly last?: ReadonlySet<string>;
}

/** Longer than any frame takes: a page left and come back to doesn't stand still to make up for the time it was away. */
const LONGEST_AWAY_MS = 500;

interface Job {
  readonly name: string;
  /** Goes one step on; true once that was the last. */
  readonly step: () => boolean;
}

/** Work too long for one frame, such as making a fighter's moves ready: a little of it is done in each, so the picture never stands still. */
export class BitByBit {
  private readonly now: () => number;
  private jobs: readonly Job[] = [];
  private stoppedAt: number;

  /** `now` tells the time in ms. */
  constructor(now: () => number = () => performance.now()) {
    this.now = now;
    this.stoppedAt = now();
  }

  /** Takes on this work, after what it has already; resolves with what it comes to. */
  add<Result>(name: string, steps: Steps<Result>): Promise<Result> {
    return new Promise((resolve, reject) => {
      const step = () => {
        try {
          const { done, value } = steps.next();
          if (done) resolve(value);
          return done === true;
        } catch (error) {
          reject(error as Error);
          return true;
        }
      };
      this.jobs = [...this.jobs, { name, step }];
    });
  }

  /** Works a little, at least one step, on what has its turn. Called once a frame. */
  goOn({ leastMs, share }: Pace, turns: Turns = {}): void {
    const start = this.now();
    const away = Math.min(start - this.stoppedAt, LONGEST_AWAY_MS);
    this.workFor(Math.max(leastMs, away * share), start, turns);
    this.stoppedAt = this.now();
  }

  /** Does all that is left now. */
  finish(): void {
    this.workFor(Infinity, this.now(), {});
  }

  /** Drops what is left. */
  drop(): void {
    this.jobs = [];
  }

  private workFor(ms: number, start: number, { first, last }: Turns): void {
    if (this.jobs.length === 0) return;
    do {
      const job = (first && this.jobs.find(({ name }) => first.has(name))) ?? (last && this.jobs.find(({ name }) => !last.has(name))) ?? this.jobs[0];
      if (!job) break;
      if (job.step()) this.jobs = this.jobs.filter((each) => each !== job);
    } while (this.now() - start < ms);
    performance.measure(TIMED_AS, { start, end: this.now() });
  }
}
