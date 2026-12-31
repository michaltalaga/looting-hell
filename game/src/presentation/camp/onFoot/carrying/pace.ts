import { turnedBetween, turnToward } from "../../road/ground";
import type { Trail, Trailed } from "./trail";

/** How many rounds of steps the shorter-legged of the two takes in a second, and how fast they get up to that pace and stop for whoever crosses their way, in metres a second squared. */
const PACE = { rounds: 1.1, builds: 1.1, stops: 1.8 } as const;
/** Round a bend they go no faster than turns the stretcher by so much in a second, in degrees, nor than takes the one behind so many times as far as they usually go. */
const BENDS = { turns: 48, behind: 1.5 } as const;
/** They go on by no more than this at a time, in seconds, or they would be past a sharp bend before they are slow enough for it. */
const AT_ONCE = 1 / 30;

/** How far along the way the one in front is, and how fast, in metres and in metres a second. */
export interface Going {
  readonly along: number;
  readonly speed: number;
}

/** How fast two with a stretcher go along a way, forth or back: only as fast as they can still stop in time, or slow down for a bend. */
export class Pace {
  private readonly trail: Trail;
  private readonly most: number;
  /** How fast they may go from each look at the trail to the next, so that they are slow enough at each bend ahead. */
  private readonly bends: readonly number[];

  /** `stride`: how far a round of steps gets the shorter-legged of the two, in metres. */
  constructor(trail: Trail, stride: number) {
    this.trail = trail;
    this.most = PACE.rounds * stride;
    this.bends = speedsAlong(trail, this.most);
  }

  /** So many seconds later, on the way to where they stop next, at such a share of how fast they usually go. */
  wentOn(going: Going, seconds: number, stop: number, share: number): Going {
    const times = Math.ceil(seconds / AT_ONCE);
    let now = going;
    for (let time = 0; time < times; time += 1) now = this.wentOnALittle(now, seconds / times, stop, share);
    return now;
  }

  private wentOnALittle({ along, speed }: Going, seconds: number, stop: number, share: number): Going {
    const left = Math.abs(stop - along);
    const most = Math.max(this.most * share, speed - PACE.stops * seconds);
    const faster = Math.min(most, speed + PACE.builds * seconds, Math.sqrt(2 * PACE.builds * left), this.bends[this.trail.nextAfter(along) - 1] ?? this.most);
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

/** How fast a stretcher may go from each look at its trail to the next, in metres a second: slower the sharper it turns there and the further that takes the one behind, and before that no faster than they can slow down for it. */
function speedsAlong(trail: Trail, usual: number): readonly number[] {
  const { looks } = trail;
  const speeds = looks.slice(1).map((to, index) => {
    const from = looks[index] as Trailed;
    const turned = Math.abs(turnedBetween(turnToward(from.at, from.ahead), turnToward(to.at, to.ahead)));
    return (to.along - from.along) / Math.max(turned / BENDS.turns, Math.abs(to.gone - from.gone) / (BENDS.behind * usual));
  });
  for (let index = speeds.length - 2; index >= 0; index -= 1) speeds[index] = Math.min(speeds[index] as number, Math.sqrt((speeds[index + 1] as number) ** 2 + 2 * PACE.builds * ((looks[index + 1] as Trailed).along - (looks[index] as Trailed).along)));
  return speeds;
}
