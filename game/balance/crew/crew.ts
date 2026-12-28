import type { Job, TaleOf } from "../play/job.ts";

/** Whoever plays jobs, by as many hands as there are: on threads of this computer, in a browser, or one after another. */
export interface Crew {
  /** What each job comes to, in the order they were given. `onPlayed` is told how many are done as each is. */
  play<J extends Job>(jobs: readonly J[], onPlayed?: (done: number) => void): Promise<readonly TaleOf<J>[]>;
}

/** One of a crew: plays a single job at a time. */
export type Hand = <J extends Job>(job: J) => Promise<TaleOf<J>>;

/** How many threads play on a computer that has so many cores: half of them, as whoever sits at it is doing something else meanwhile. */
export function threadsFor(cores: number): number {
  return Math.max(1, Math.floor(cores / 2));
}

/** A crew of these hands: each takes the next job as soon as it is done with the last, as some take far longer than others. */
export function crewOf(hands: readonly Hand[]): Crew {
  return {
    async play<J extends Job>(jobs: readonly J[], onPlayed: (done: number) => void = () => undefined) {
      const tales: TaleOf<J>[] = [];
      let [next, done] = [0, 0];
      const workOn = async (hand: Hand) => {
        for (let at = next++; at < jobs.length; at = next++) {
          tales[at] = await hand(jobs[at] as J);
          onPlayed(done += 1);
        }
      };
      await Promise.all(hands.map(workOn));
      return tales;
    },
  };
}
