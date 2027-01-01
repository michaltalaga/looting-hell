import type { Ladder } from "../road/gathering";
import type { GroundPoint, Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import type { SetIn } from "./home/relicWindow";

/** Where somebody stood as they let go of what they held, and at which moment of which move, from 0 to 1: it stays as it was in their hands then. */
export interface Left extends Standing {
  readonly clip: string;
  readonly at: number;
}

/** How somebody is at one moment: where, and how they hold themselves. */
export interface Stance extends Standing {
  readonly pose: Pose;
  /** Where they stand, or would stand, to take up what they hold: it lies on the ground before them there, and how far it is on its way there from their hands, from 0 to 1. */
  readonly putDown?: Standing & { readonly share: number };
  /** Where they left what they hold: it is there now, not in their hands. */
  readonly left?: Left;
  /** The ladder they are on, or whose loft they are on. */
  readonly loft?: Ladder;
  /** The foot of what they are high up in where no ladder leads, such as a hanging cage: how high they are is counted from the ground there. */
  readonly hangsOver?: GroundPoint;
  /** Where what they bear stands upright, or lies, how deep in the earth, in metres, and how far it is on its way there from their hands, from 0 to 1. */
  readonly setUp?: Standing & { readonly share: number; readonly deep?: number };
  /** Where what they bring is to stand, and how far it is on its way there. */
  readonly setIn?: SetIn;
  /** Where the end of the long shovel they bear is to be, how high in the world, and how nearly it is there from where their hands have it, from 0 to 1. */
  readonly reaches?: Standing & { readonly height: number; readonly share: number };
}

/** A stretch of what somebody does: how many seconds it takes, and how they are at each of them. */
export interface Act {
  readonly lasts: number;
  readonly at: (seconds: number) => Stance;
}

/** The same from its end to its start. */
export const playedBackwards = ({ lasts, at }: Act): Act => ({ lasts, at: (seconds) => at(lasts - seconds) });

/** Somebody who does one thing after another, and stays as the last one left them. */
export class Performer {
  private acts: readonly { readonly from: number; readonly act: Act }[];

  /** Is held so from the beginning, or since `now`. */
  constructor(stance: Stance, now = 0) {
    this.acts = [{ from: now, act: { lasts: 0, at: () => stance } }];
  }

  /** When they are done with all they have to do. */
  get freeAt(): number {
    return Math.max(...this.acts.slice(-1).map(({ from, act }) => from + act.lasts));
  }

  /** Does these next, once done with what they are at, and no sooner than `from`; says when they will be done. */
  thereafter(from: number, ...acts: readonly Act[]): number {
    for (const act of acts) this.acts = [...this.acts, { from: Math.max(from, this.freeAt), act }];
    return this.freeAt;
  }

  /** Drops whatever they are at, and does these from now on. */
  instead(now: number, ...acts: readonly Act[]): number {
    const left = this.at(now);
    this.acts = [{ from: now, act: { lasts: 0, at: () => left } }];
    return this.thereafter(now, ...acts);
  }

  /** Goes on with what they are at until then, and does these in place of all that would have come after; says when they will be done. */
  from(then: number, ...acts: readonly Act[]): number {
    this.acts = this.acts.filter(({ from }, index) => index === 0 || from < then).map(({ from, act }) => ({ from, act: { ...act, lasts: Math.min(act.lasts, Math.max(0, then - from)) } }));
    return this.thereafter(then, ...acts);
  }

  at(now: number): Stance {
    const { from, act } = this.acts.findLast((each) => each.from <= now) ?? (this.acts[0] as (typeof this.acts)[number]);
    return act.at(Math.min(act.lasts, Math.max(0, now - from)));
  }
}
