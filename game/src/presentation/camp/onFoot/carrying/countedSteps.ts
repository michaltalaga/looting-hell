import { shareOf } from "../../../../domain/shares";
import type { Stride } from "../stretcher";

/** So many rounds of steps have been taken by here, so far along the way, in metres. */
interface Counted {
  readonly at: number;
  readonly rounds: number;
}

/** How far through their steps somebody is wherever they are along a way, forth or back: as far as they have come, so that no foot slides, and with both feet under them wherever they stop, for which each step is a little longer or shorter. */
export class CountedSteps {
  private readonly steps: Stride;
  private readonly counted: readonly Counted[];

  private constructor(steps: Stride, counted: readonly Counted[]) {
    this.steps = steps;
    this.counted = counted;
  }

  /** From one place along the way, where both feet are under them, to each of these where they stop, in any order. */
  static from(at: number, steps: Stride, stops: readonly number[]): CountedSteps {
    return new CountedSteps(steps, [{ at, rounds: steps.settles }]).to(stops);
  }

  /** The same steps up to so far along, and from there on such that they can stop at these places instead. */
  turnedAt(along: number, stops: readonly number[]): CountedSteps {
    return new CountedSteps(this.steps, [...this.counted.filter(({ at }) => at < along), { at: along, rounds: this.at(along) }]).to(stops);
  }

  /** How many rounds they have taken so far along the way; as many as where the counting begins or ends beyond that. */
  at(along: number): number {
    const to = this.counted.find(({ at }) => at >= along) ?? (this.counted.at(-1) as Counted);
    const from = this.counted.findLast(({ at }) => at < along) ?? to;
    return from.rounds + (to.rounds - from.rounds) * shareOf(along, from.at, to.at);
  }

  private to(stops: readonly number[]): CountedSteps {
    const isAhead = (stop: number) => stop > (this.counted.at(-1) as Counted).at;
    const counted = stops.filter(isAhead).toSorted((one, other) => one - other).reduce((soFar, stop) => [...soFar, this.settledAt(stop, soFar.at(-1) as Counted)], this.counted);
    return new CountedSteps(this.steps, counted);
  }

  /** With both feet under them again at a place, after about as many steps as it takes to get there, and one at least. */
  private settledAt(at: number, from: Counted): Counted {
    const { stride, settles } = this.steps;
    const taken = (from.rounds - settles) * 2;
    const steps = Math.max(Math.ceil(taken + 0.5), Math.round(taken + (at - from.at) / (stride / 2)));
    return { at, rounds: settles + steps / 2 };
  }
}
