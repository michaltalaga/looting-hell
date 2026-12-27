import type { Board } from "../../../domain/battle/board";
import type { Footprint } from "../../../domain/battle/footprint";
import { cornersOf, liesBetween } from "../../../domain/battle/footprint";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../domain/battle/point";

/** How near somebody walks past what stands on the board, from their middle to its edge, in metres. The middle of an open cell is never nearer (`HexLattice.under`). */
const BESIDE_THINGS = 0.34;
/** How near two people pass each other, from middle to middle, in metres. */
export const BESIDE_PEOPLE = 1;
/** How near they squeeze past each other where there is no other way. Between two who stand on cells next to each other there is room for that. */
export const SQUEEZED = 0.6;

/** Something that stands on the board, with the room kept beside its sides, its corners, which are gone round, and how far from its middle all of that reaches. */
interface Thing {
  readonly at: Point;
  readonly reach: number;
  readonly sides: readonly Footprint[];
  readonly corners: readonly Point[];
}

/** The ground of a board as somebody walks over it: which straight lines are clear, and the way from one spot to another, from cell to cell only where it can't be straight. */
export class OpenGround {
  private readonly space: GridSpace;
  private readonly things: readonly Thing[];

  constructor({ obstacles }: Pick<Board, "obstacles">, space: GridSpace) {
    this.space = space;
    this.things = obstacles.flatMap(({ footing }) => (footing ? [thingOn(footing)] : []));
  }

  /** Whether somebody can walk straight from one spot to another, past all that stands there and past these people. */
  isClear(from: Point, to: Point, people: readonly Point[] = [], beside = BESIDE_PEOPLE): boolean {
    if (this.space.cellAt(to) === null || people.some((one) => comesWithin(one, from, to, beside))) return false;
    return !this.things.some((thing) => comesInto(thing, from, to));
  }

  /** The shortest way from a spot to the nearest cell that will do, round these people, as straight as it can be; null where none can be got to. */
  wayTo(from: Point, will: (cell: Point) => boolean, people: readonly Point[]): readonly Point[] | null {
    return this.wayPast(from, will, people, { taken: people, beside: BESIDE_PEOPLE });
  }

  /** The same for one who squeezes through between them, where they leave no way round. */
  wayThrough(from: Point, will: (cell: Point) => boolean, people: readonly Point[]): readonly Point[] | null {
    return this.wayPast(from, will, people, { taken: [], beside: SQUEEZED });
  }

  /** `taken`: whose cells can't be come through; `beside`: how near people are passed. */
  private wayPast(from: Point, will: (cell: Point) => boolean, people: readonly Point[], { taken, beside }: { readonly taken: readonly Point[]; readonly beside: number }): readonly Point[] | null {
    const start = this.stepOnto(from, taken);
    if (!start) return null;
    const free = (cell: Point) => will(cell) && !this.isTaken(cell, people);
    if (free(start)) return this.straightened(from, [start], people, beside);
    const walk = this.space.reachable(start, Infinity, { occupied: (cell) => this.isTaken(cell, taken), stopsAt: () => false }).find(({ to }) => free(to));
    return walk ? this.straightened(from, [start, ...walk.route], people, beside) : null;
  }

  /** The cell a way from this spot begins on: its own, or, for one who walks across a closed one's corner or past somebody on theirs, the nearest beside it that is clear to walk to. */
  private stepOnto(from: Point, people: readonly Point[]): Point | null {
    const own = this.space.cellAt(from);
    if (own && this.space.isOpen(own) && !this.isTaken(own, people)) return own;
    const metres = (cell: Point) => Math.hypot(cell.x - from.x, cell.z - from.z);
    const beside = this.space.neighbours(from).filter((cell) => !this.isTaken(cell, people)).toSorted((one, other) => metres(one) - metres(other));
    return beside.find((cell) => this.isClear(from, cell, people)) ?? beside.find((cell) => this.isClear(from, cell)) ?? beside[0] ?? null;
  }

  private isTaken(cell: Point, people: readonly Point[]): boolean {
    return people.some((one) => this.space.sameCell(one, cell));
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
  if (metresFrom(at, from, to) > reach) return false;
  return sides.some((side) => liesBetween(side, from, to)) || corners.some((corner) => comesWithin(corner, from, to, BESIDE_THINGS));
}

/** Whether the straight way from one spot to another comes this near to a third; where it begins that near already, it must only not come nearer still. */
export function comesWithin(spot: Point, from: Point, to: Point, metres: number): boolean {
  const nearest = metresFrom(spot, from, to);
  return nearest < metres && nearest < Math.hypot(from.x - spot.x, from.z - spot.z);
}

/** How far a spot is from the straight way between two others where that is nearest to it. */
function metresFrom(spot: Point, from: Point, to: Point): number {
  const [x, z] = [to.x - from.x, to.z - from.z];
  const length = x * x + z * z;
  const share = length === 0 ? 0 : Math.min(1, Math.max(0, ((spot.x - from.x) * x + (spot.z - from.z) * z) / length));
  return Math.hypot(from.x + share * x - spot.x, from.z + share * z - spot.z);
}
