import type { GroundPoint, Standing } from "../../road/ground";
import type { Act, Stance } from "../performer";
import type { Gait } from "../rooms";
import type { Bearers, Litter } from "../stretcher";

/** What it takes for somebody to go from where they stand past some places to the last of them, where they are to face so, on their own feet; before they turn round they step back so far, in metres, where something lies right before them. */
export type Goes = (from: Standing, way: readonly GroundPoint[], turn: number, gait: Gait, stepsBack?: number) => Act;

/** Two at the ends of a stretcher, who are about to do something with it there. */
export interface Two {
  readonly places: Bearers<Standing>;
  readonly goes: Bearers<Goes>;
}

/** Something that two do with their stretcher where they stand, instead of carrying it on, from its beginning to its end. */
export interface Deed {
  /** In seconds. */
  readonly lasts: number;
  at(seconds: number): DeedSoFar;
}

/** A moment of it. */
export interface DeedSoFar extends Pick<Litter, "held" | "tips"> {
  readonly stances: Bearers<Stance>;
  /** How deep the stretcher has gone down, and how far up the ropes reach that it is let down by; not at all when left out. */
  readonly sunk?: number;
  readonly roped?: number;
  /** How far to its left they have come with it, in metres. */
  readonly over?: number;
  /** Whether whoever they carry isn't on it now. */
  readonly isLost?: boolean;
}
