import { turnedBetween, turnToward } from "../../road/ground";
import type { RoundedWay } from "../roundedWay";
import { APART } from "../stretcher";

/** How many rounds of steps the shorter-legged of the two takes in a second, and how fast they get up to that pace and stop for whoever crosses their way, in metres a second squared. */
const PACE = { rounds: 1.1, builds: 1.1, stops: 1.8 } as const;
/** Round a bend they go no faster than turns the stretcher by so much in a second, in degrees. A way is looked at for bends every so many metres: that often, as whoever is behind gets round a sharp one within a step of the one in front. */
const BENDS = { turns: 48, every: 0.05 } as const;

/** How far along the way the one in front is, and how fast, in metres and in metres a second. */
export interface Going {
  readonly along: number;
  readonly speed: number;
}

/** How fast two with a stretcher go along a way, forth or back: only as fast as they can still stop in time, or slow down for a bend. */
export class Pace {
  private readonly most: number;
  /** How fast they may go every so many metres of the way, so that they are slow enough at each bend ahead. */
  private readonly bends: readonly number[];

  /** `stride`: how far a round of steps gets the shorter-legged of the two, in metres. */
  constructor(way: RoundedWay, stride: number) {
    this.most = PACE.rounds * stride;
    this.bends = speedsAlong(way);
  }

  /** So many seconds later, on the way to where they stop next, at such a share of how fast they usually go. */
  wentOn({ along, speed }: Going, seconds: number, stop: number, share: number): Going {
    const left = Math.abs(stop - along);
    const most = Math.max(this.most * share, speed - PACE.stops * seconds);
    const faster = Math.min(most, speed + PACE.builds * seconds, Math.sqrt(2 * PACE.builds * left), this.bends[Math.floor(along / BENDS.every)] ?? this.most);
    return { along: nearer(along, stop, faster * seconds), speed: faster };
  }
}

/** So many seconds later, as they come to a stop where they are. */
export function slowed({ along, speed }: Going, seconds: number, stop: number): Going {
  const slower = Math.max(0, speed - PACE.stops * seconds);
  return { along: nearer(along, stop, slower * seconds), speed: slower };
}

/** Where they stand who come to a stop from now on, on the way to where they stop next. */
export const standsStill = ({ along, speed }: Going, stop: number): number => nearer(along, stop, speed ** 2 / (2 * PACE.stops));

/** So much nearer to a place along the way, ahead or behind, and no further than there. */
const nearer = (along: number, to: number, by: number): number => (to >= along ? Math.min(to, along + by) : Math.max(to, along - by));

/** How fast a stretcher may go at every so many metres of a way, in metres a second: slower the sharper it turns there, and before that no faster than they can slow down for it. */
function speedsAlong(way: RoundedWay): readonly number[] {
  const turnAt = (along: number) => turnToward(way.at(way.behind(along, APART)), way.at(along));
  const turns = Array.from({ length: Math.ceil(way.long / BENDS.every) + 1 }, (_, index) => turnAt(index * BENDS.every));
  const speeds = turns.slice(1).map((turn, index) => (BENDS.turns * BENDS.every) / Math.abs(turnedBetween(turns[index] as number, turn)));
  for (let index = speeds.length - 2; index >= 0; index -= 1) speeds[index] = Math.min(speeds[index] as number, Math.sqrt((speeds[index + 1] as number) ** 2 + 2 * PACE.builds * BENDS.every));
  return speeds;
}
