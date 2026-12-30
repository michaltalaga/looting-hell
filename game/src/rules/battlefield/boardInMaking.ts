import type { Obstacle, SceneryPiece } from "../../domain/battle/board";
import { groundOf, obstaclesOf } from "../../domain/battle/board";
import { doorsOf } from "../../domain/battle/doors";
import type { Footprint } from "../../domain/battle/footprint";
import { areNearer, cornersOf, footprintOver, spotOf } from "../../domain/battle/footprint";
import type { BoardPlan, BoardRequirement, PutWays } from "../../domain/battle/ports/boardMaking";
import type { Seating } from "../../domain/battle/ports/seating";
import type { Area, Point } from "../../domain/battle/point";
import { contains } from "../../domain/battle/point";
import type { FieldRoom, PropDefinition } from "../../domain/model/battlefield";

/** Metres kept free round every piece, so pieces never touch. */
export const PIECE_GAP = 0.3;
/** How far pieces may overlap and still only touch, or reach past an edge: less than anyone sees, more than sums in floating point are off by. */
const TOUCHING = 1e-6;
/** How far out from each door of a house the ground stays free, in metres. */
const DOORSTEP = 2;

/** What a board is begun with, before anything stands on it. */
export interface BoardBegun {
  readonly size: FieldRoom;
  readonly plan: BoardPlan;
  /** What the board keeps whatever is put on it. */
  readonly requirements: readonly BoardRequirement[];
  readonly seating: Seating;
}

/** A board while its pieces are put down one by one: what stands on it so far, and whether there is room for one more. */
export class BoardInMaking {
  readonly pieces: SceneryPiece[] = [];
  readonly obstacles: Obstacle[] = [];
  private readonly begun: BoardBegun;
  private readonly taken: Footprint[] = [];
  private readonly keepClear: Footprint[];

  constructor(begun: BoardBegun) {
    this.begun = begun;
    this.keepClear = [...begun.plan.clear, ...begun.plan.deployment].map(footprintOver);
  }

  /** Puts a piece down right here, whatever the board has to keep: whoever says where everything stands sees to that. */
  stand(prop: PropDefinition, at: Point, turn: number): void {
    const added = obstaclesOf(prop, at, turn, this.pieces.length);
    this.pieces.push({ propId: prop.id, at, turn });
    this.taken.push(groundOf(prop, at, turn));
    this.keepClear.push(...doorstepsOf(added));
    this.obstacles.push(...added);
  }

  /** Puts a piece down near a spot on this ground if it fits there and the board keeps what it must; whether it did. */
  put(prop: PropDefinition, wanted: Point, turn: number, ground: Area, { room = PIECE_GAP, exactly = false }: PutWays): boolean {
    const { size: { width, depth }, plan, requirements, seating } = this.begun;
    const isFree = (footprint: Footprint) => isWithin(footprint, width, depth) && !this.taken.some((other) => areNearer(footprint, other, room - TOUCHING));
    const standsAt = (spot: Point) => obstaclesOf(prop, spot, turn, this.pieces.length);
    const fits = (spot: Point) => {
      const footprint = groundOf(prop, spot, turn);
      return contains(ground, spot) && isFree(footprint) && !this.keepClear.some((clear) => areNearer(footprint, clear, -TOUCHING)) && doorstepsOf(standsAt(spot)).every(isFree);
    };
    const at = (exactly ? [wanted] : spotsFor(prop, wanted, turn, seating)).find(fits);
    if (!at || !requirements.every((keeps) => keeps({ width, depth, plan, obstacles: this.obstacles }, standsAt(at)))) return false;
    this.stand(prop, at, turn);
    return true;
  }
}

/** The ground before each of these doors, on the outside. */
function doorstepsOf(obstacles: readonly Obstacle[]): readonly Footprint[] {
  return doorsOf({ obstacles }).map(({ ground }) => ({ ...ground, at: spotOf(ground, 0, (ground.depth + DOORSTEP) / 2), depth: DOORSTEP }));
}

/** Where a piece may stand near a spot, the best first: where it fits the cells, or a house's doors and windows do, or right there when it blocks nobody. */
function spotsFor(prop: PropDefinition, wanted: Point, turn: number, seating: Seating): readonly Point[] {
  const parts = obstaclesOf(prop, wanted, turn, 0);
  if (prop.house) return seating.seatsJoining(groundOf(prop, wanted, turn), parts.flatMap(({ wall, footprint }) => (wall && wall.kind !== "wall" ? [footprint] : []))).map(({ at }) => at);
  const footing = parts[0]?.footing;
  if (!footing) return [wanted];
  return seating.seats(footing).map((seat) => ({ x: wanted.x + seat.at.x - footing.at.x, z: wanted.z + seat.at.z - footing.at.z }));
}

function isWithin(footprint: Footprint, width: number, depth: number): boolean {
  return cornersOf(footprint).every(({ x, z }) => x >= -TOUCHING && z >= -TOUCHING && x <= width + TOUCHING && z <= depth + TOUCHING);
}
