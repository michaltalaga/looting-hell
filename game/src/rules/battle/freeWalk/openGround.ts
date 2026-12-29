import type { BattleFighter } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { cornersOf, liesBetween, seenFrom, sharesOver } from "../../../domain/battle/footprint";
import { inTheWayFrom } from "../../../domain/battle/inTheWay";
import type { GridSpace, Whereabouts } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";
import { heightOf, isSameSpot, METRES_A_STEP, metresBetween, metresFromWay, partWay } from "../../../domain/battle/point";
import type { Stairs } from "../../../domain/battle/storeys";
import { A_HAIR, flightAt, floorUnder, heightOn, levelOf } from "../../../domain/battle/storeys";

/** How near somebody walks past what stands on the board, from their middle to its edge, in metres. The middle of an open cell is never nearer (`HexLattice.under`). */
const BESIDE_THINGS = 0.34;
/** How near two people pass each other, from middle to middle, in metres. */
export const BESIDE_PEOPLE = 1;
/** How near they squeeze past each other where there is no other way. Between two who stand on cells next to each other there is room for that. */
export const SQUEEZED = 0.6;
/** How far off the middle of stairs somebody on them may be, in metres: they go up and down in single file, and nobody steps over their side. */
const ON_STAIRS = 0.01;
/** How far beyond both ends of stairs people still go in line with them, in metres: to the middle of the cell there. */
const BEYOND_STAIRS = METRES_A_STEP / 2 + ON_STAIRS;

/** Whoever is this near to a doorway they go through, in metres, is in it. */
const DOORSTEP = 0.6;

/** Something that stands on the board, with the room kept beside its sides, its corners, which are gone round, and how far from its middle all of that reaches. */
interface Thing {
  readonly at: Point;
  readonly reach: number;
  readonly sides: readonly Footprint[];
  readonly corners: readonly Point[];
}

/** A place on a way with room for one file: stairs, or the doorway of a house. */
export interface Narrow {
  readonly place: Footprint;
  /** Whether the way leads through it toward its front, so up stairs, or the other way. */
  readonly isForward: boolean;
  /** Where the way comes to it. */
  readonly onto: Point;
  /** How far it is to there, in metres: none for whoever is in it. */
  readonly metres: number;
}

/** The ground of a board as somebody walks over it: which straight lines are clear, and the way from one spot to another, from cell to cell only where it can't be straight. */
export class OpenGround {
  private readonly space: GridSpace;
  private readonly things: readonly Thing[];
  private readonly stairs: readonly Stairs[];
  private readonly doorways: readonly Footprint[];

  constructor({ obstacles, stairs = [] }: Pick<Board, "obstacles"> & Partial<Pick<Board, "stairs">>, space: GridSpace) {
    this.space = space;
    this.stairs = stairs;
    this.doorways = obstacles.flatMap(({ footprint, wall }) => (wall?.kind === "door" ? [footprint] : []));
    this.things = obstacles.flatMap(({ footing }) => (footing ? [thingOn(footing)] : []));
  }

  /** Whether somebody can walk straight from one spot to another, past all that stands there and past these people. */
  isClear(from: Point, to: Point, people: readonly Point[] = [], beside = BESIDE_PEOPLE): boolean {
    if (this.space.cellAt(to) === null || people.some((one) => comesWithin(one, from, to, beside))) return false;
    if (this.stairs.some((stairs) => leadsAlong(stairs, from, to))) return true;
    // Anywhere but along stairs there is a way only over one floor, and what stands on another is in nobody's way.
    const level = floorUnder(from);
    return level !== null && level === floorUnder(to) && !this.things.some((thing) => levelOf(thing.at) === level && comesInto(thing, from, to));
  }

  /** The first narrow place on a way from here, or null where there is none. */
  narrowAhead(at: Point, route: readonly Point[]): Narrow | null {
    let [from, before] = [at, 0];
    for (const to of route) {
      const narrow = this.narrowOn(from, to);
      if (narrow) return { ...narrow, metres: Math.max(0, before + narrow.metres) };
      before += metresBetween(from, to);
      from = to;
    }
    return null;
  }

  /** Whether somebody's way leads through no narrow place. */
  isOpenFor({ at, route }: Pick<BattleFighter, "at" | "route">): boolean {
    return this.narrowAhead(at, route) === null;
  }

  /** Whether whoever stands on this cell is in the way of all who use some stairs. */
  isAtStairs(cell: Point): boolean {
    return this.space.isAtStairs(cell);
  }

  /** The shortest way from a spot to the nearest cell that will do, round these people, as straight as it can be; null where none can be got to. `lie`: where all of them are, if that is known. */
  wayTo(from: Point, will: (cell: Point) => boolean, people: readonly Point[], lie?: Whereabouts): readonly Point[] | null {
    return this.wayPast(from, { will, lie }, people, { taken: [...people, ...this.behindOnStairs(from, people)], beside: BESIDE_PEOPLE });
  }

  /** The same for one who squeezes through between them, where they leave no way round. */
  wayThrough(from: Point, will: (cell: Point) => boolean, people: readonly Point[], lie?: Whereabouts): readonly Point[] | null {
    return this.wayPast(from, { will, lie }, people, { taken: [], beside: SQUEEZED });
  }

  /** The same right to one spot, round these people or between them. */
  wayRightTo(from: Point, spot: Point, people: readonly Point[]): readonly Point[] | null {
    return this.wayTo(from, (cell) => isSameSpot(cell, spot), people, { at: spot, steps: 0 });
  }

  wayRightThrough(from: Point, spot: Point, people: readonly Point[]): readonly Point[] | null {
    return this.wayThrough(from, (cell) => isSameSpot(cell, spot), people, { at: spot, steps: 0 });
  }

  private narrowOn(from: Point, to: Point): Narrow | null {
    if (heightOf(from) !== heightOf(to)) {
      const stairs = this.stairs.find((flight) => leadsAlong(flight, from, to));
      return stairs ? { place: stairs, isForward: heightOf(to) > heightOf(from), onto: from, metres: 0 } : null;
    }
    for (const door of this.doorways) {
      const share = levelOf(door.at) === levelOf(from) ? sharesOver(door, from, to)?.[0] : undefined;
      if (share !== undefined) return { place: door, isForward: seenFrom(door, to).z > seenFrom(door, from).z, onto: partWay(from, to, share), metres: share * metresBetween(from, to) - DOORSTEP };
    }
    return null;
  }

  /** `taken`: whose places can't be come through; `beside`: how near people are passed. */
  private wayPast(from: Point, { will, lie }: { readonly will: (cell: Point) => boolean; readonly lie: Whereabouts | undefined }, people: readonly Point[], { taken, beside }: { readonly taken: readonly Point[]; readonly beside: number }): readonly Point[] | null {
    const start = this.stepOnto(from, taken);
    if (!start) return null;
    const isTaken = this.space.crowding(people);
    const free = (cell: Point) => will(cell) && !isTaken(cell);
    if (free(start)) return this.straightened(from, [start], people, beside);
    const walk = this.space.nearest(start, { occupied: inTheWayFrom(from, taken, this.space), stopsAt: () => false }, free, lie);
    if (!walk) return null;
    const route = [start, ...walk.route];
    // Whoever stands on the way itself is to be moved on, not walked round.
    return this.straightened(from, route, people.filter((one) => !this.isTaken(one, route)), beside);
  }

  /** The cell a way from this spot begins on: its own, or, for one who walks across a closed one's corner or past somebody on theirs, the nearest beside it that is clear to walk to. */
  private stepOnto(from: Point, people: readonly Point[]): Point | null {
    const own = this.space.cellAt(from);
    const isInTheWay = inTheWayFrom(from, people, this.space);
    // Whoever stands in the middle of theirs is there already, however near to it another has come.
    if (own && this.space.isOpen(own) && (isSameSpot(own, from) || !isInTheWay(own))) return own;
    const metres = (cell: Point) => metresBetween(cell, from);
    const beside = this.space.neighbours(from).filter((cell) => !isInTheWay(cell)).toSorted((one, other) => metres(one) - metres(other));
    const clear = beside.find((cell) => this.isClear(from, cell, people)) ?? beside.find((cell) => this.isClear(from, cell));
    // Among people, who can make room, a way that begins through a thing is none.
    return clear ?? (people.length > 0 ? null : beside[0] ?? null);
  }

  /** The next cell from somebody on stairs that is behind one of these, who is on the same: nobody gets past there. */
  private behindOnStairs(from: Point, people: readonly Point[]): readonly Point[] {
    const flight = flightAt(this.stairs, from);
    if (!flight) return [];
    const others = people.filter((one) => flightAt(this.stairs, one) === flight);
    return this.space.neighbours(from).filter((cell) => others.some((one) => metresBetween(one, cell) < metresBetween(from, cell)));
  }

  /** Whether one of these leaves nobody else room to stand on this cell. */
  isTaken(cell: Point, people: readonly Point[]): boolean {
    return people.some((one) => this.space.crowds(one, cell));
  }

  /** A way from cell to cell with every corner cut that can be: from each spot straight to the last one it is clear to. */
  private straightened(from: Point, route: readonly Point[], people: readonly Point[], beside: number): readonly Point[] {
    const straight: Point[] = [];
    let at = from;
    for (let next = 0; next < route.length; next += 1) {
      for (let last = route.length - 1; last > next; last -= 1) if (this.isClear(at, route[last] as Point, people, beside)) next = last;
      at = route[next] as Point;
      straight.push(at);
    }
    return straight;
  }
}

function thingOn(footing: Footprint): Thing {
  const { at, width, depth } = footing;
  return {
    at,
    reach: Math.hypot(width, depth) / 2 + BESIDE_THINGS,
    sides: [{ ...footing, width: width + 2 * BESIDE_THINGS }, { ...footing, depth: depth + 2 * BESIDE_THINGS }],
    corners: cornersOf(footing),
  };
}

function comesInto({ at, reach, sides, corners }: Thing, from: Point, to: Point): boolean {
  if (metresFromWay(at, from, to) > reach) return false;
  return sides.some((side) => liesBetween(side, from, to)) || corners.some((corner) => comesWithin(corner, from, to, BESIDE_THINGS));
}

/** Whether the straight way from one spot to another comes this near to a third; where it begins that near already, it must only not come nearer still. */
export function comesWithin(spot: Point, from: Point, to: Point, metres: number): boolean {
  const nearest = metresFromWay(spot, from, to);
  return nearest < metres && nearest < metresBetween(from, spot);
}

/** Whether the straight way between two spots is a part of the way up stairs: before their foot, up them, or beyond their head, but not over a bend between those. */
function leadsAlong(stairs: Stairs, from: Point, to: Point): boolean {
  const half = stairs.depth / 2;
  const [start, end] = [from, to].map((at) => ({ ...seenFrom(stairs, at), y: heightOf(at) - heightOn(stairs, at) })) as [Required<Point>, Required<Point>];
  if ([start, end].some(({ x, y, z }) => Math.abs(x) > ON_STAIRS || Math.abs(y) > ON_STAIRS || Math.abs(z) > half + BEYOND_STAIRS)) return false;
  const [low, high] = [Math.min(start.z, end.z), Math.max(start.z, end.z)];
  return high <= -half + A_HAIR || low >= half - A_HAIR || (low >= -half - A_HAIR && high <= half + A_HAIR);
}
