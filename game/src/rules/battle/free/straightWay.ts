import type { Obstacle } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { passesWithin } from "../../../domain/battle/footprint";
import type { WalkLimits } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf, isSameSpot, metresBetween, metresFromWay, partWay } from "../../../domain/battle/point";
import { levelOf } from "../../../domain/battle/storeys";
import { FIGHTER_ROOM } from "../hexLattice";
import { CELL } from "./fineLattice";

/** How much nearer than a fighter's own room a straight way may come to a thing, in metres: the middle of the cells it leads over may be that much off it. */
const NARROWER = 0.01;

/** Something nobody walks through, and how far from its middle all of the room round it reaches. */
interface Thing {
  readonly footing: Footprint;
  readonly reach: number;
}

/** A spot of a way: those of a lane are gone over one by one, never cut short. */
export interface WaySpot {
  readonly at: Point;
  readonly isInLane: boolean;
}

/** Makes ways straight that were found from cell to cell. */
export class StraightWay {
  private readonly things: readonly Thing[];

  constructor(obstacles: readonly Pick<Obstacle, "footing">[]) {
    this.things = obstacles.flatMap(({ footing }) => (footing ? [{ footing, reach: Math.hypot(footing.width, footing.depth) / 2 + FIGHTER_ROOM }] : []));
  }

  /** The way from here over these spots with every corner cut that can be, as spots no further apart than a cell, so that whoever goes it is looked after at every step. */
  along(from: Point, spots: readonly WaySpot[], limits: WalkLimits): readonly Point[] {
    const way: Point[] = [];
    let at = from;
    for (let next = 0; next < spots.length; next += 1) {
      const lane = spots.findIndex(({ isInLane }, index) => index >= next && isInLane);
      const furthest = lane === -1 ? spots.length - 1 : lane;
      for (let last = furthest; last > next; last -= 1) if (this.isClear(at, (spots[last] as WaySpot).at, limits)) next = last;
      const to = (spots[next] as WaySpot).at;
      way.push(...spotsBetween(at, to));
      at = to;
    }
    return way.filter((spot) => !isSameSpot(spot, from));
  }

  /** Whether somebody can go straight from one spot to another over one floor, with nothing and nobody on the way, and nothing that holds them up before they are there. */
  private isClear(from: Point, to: Point, { occupied, stopsAt }: WalkLimits): boolean {
    if (heightOf(from) !== heightOf(to)) return false;
    const isPast = ({ footing, reach }: Thing) => levelOf(footing.at) !== levelOf(from) || metresFromWay(footing.at, from, to) > reach || !passesWithin(footing, from, to, FIGHTER_ROOM - NARROWER);
    return this.things.every(isPast) && spotsBetween(from, to).slice(0, -1).every((spot) => !occupied(spot) && !stopsAt(spot));
  }
}

/** The spots of a straight way, no further apart than a cell, with its end but not its beginning. */
function spotsBetween(from: Point, to: Point): readonly Point[] {
  const count = Math.max(1, Math.ceil(metresBetween(from, to) / CELL - 1e-6));
  return Array.from({ length: count }, (_, index) => (index === count - 1 ? to : partWay(from, to, (index + 1) / count)));
}
