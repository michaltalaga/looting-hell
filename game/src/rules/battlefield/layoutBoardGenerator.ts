import type { Board, Obstacle, SceneryPiece } from "../../domain/battle/board";
import { floorsOf, groundOf, obstaclesOf, stairsOf } from "../../domain/battle/board";
import { doorsOf } from "../../domain/battle/doors";
import type { Footprint } from "../../domain/battle/footprint";
import { areNearer, cornersOf, footprintOver, spotOf } from "../../domain/battle/footprint";
import type { BoardGenerator, BoardLayout, BoardRequirement, Placement, PlacementSite, PutWays } from "../../domain/battle/ports/boardMaking";
import type { Seating } from "../../domain/battle/ports/seating";
import type { Point } from "../../domain/battle/point";
import type { PropDefinition, TerrainType } from "../../domain/model/battlefield";
import type { RandomSource } from "../../domain/ports/randomSource";
import { rollBetween } from "../../domain/ports/randomSource";

/** Metres kept free round every piece, so pieces never touch. */
const PIECE_GAP = 0.3;
/** How far pieces may overlap and still only touch, or reach past an edge: less than anyone sees, more than sums in floating point are off by. */
const TOUCHING = 1e-6;
/** How far out from each door of a house the ground stays free, in metres. */
const DOORSTEP = 2;

/** What boards are made with: providers, found by the names a terrain gives, so that a new one is new code registered in the composition root. */
export interface BoardMakers {
  readonly layouts: Readonly<Record<string, BoardLayout>>;
  readonly placements: Readonly<Record<string, Placement>>;
  /** What every board keeps whatever is put on it. */
  readonly requirements: readonly BoardRequirement[];
  /** Fits what stands on a board of this size into its cells. */
  readonly seatingOf: (size: { readonly width: number; readonly depth: number }) => Seating;
}

/**
 * Makes a board from a terrain type: its layout plans the board's shape, then each prop rule's placement
 * puts its pieces down where they fit the board's cells, but none that would break what every board must keep.
 */
export class LayoutBoardGenerator implements BoardGenerator {
  private readonly makers: BoardMakers;

  constructor(makers: BoardMakers) {
    this.makers = makers;
  }

  generate(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource): Board {
    const { layouts, placements, requirements } = this.makers;
    const layout = layouts[terrain.layout];
    if (!layout) throw new Error(`Terrain "${terrain.id}" has an unknown layout "${terrain.layout}"`);
    const { width, depth } = terrain.size;
    const plan = layout.plan(terrain.size);
    const seating = this.makers.seatingOf(terrain.size);
    const keepClear = [...plan.clear, ...plan.deployment].map(footprintOver);
    const propOf = (id: string | null | undefined) => props.find((candidate) => candidate.id === id);
    const pieces: SceneryPiece[] = [];
    const taken: Footprint[] = [];
    const obstacles: Obstacle[] = [];
    for (const rule of terrain.props) {
      const prop = propOf(rule.prop);
      const place = placements[rule.place];
      if (!prop) throw new Error(`Terrain "${terrain.id}" names an unknown prop "${rule.prop}"`);
      if (!place) throw new Error(`Terrain "${terrain.id}" places "${rule.prop}" in an unknown way "${rule.place}"`);
      const put = (wanted: Point, turn: number, { room = PIECE_GAP, prop: piece = prop, exactly = false }: PutWays = {}): boolean => {
        const isFree = (ground: Footprint) => isWithin(ground, width, depth) && !taken.some((other) => areNearer(ground, other, room - TOUCHING));
        const standsAt = (spot: Point) => obstaclesOf(piece, spot, turn, pieces.length);
        const fits = (spot: Point) => {
          const ground = groundOf(piece, spot, turn);
          return isFree(ground) && !keepClear.some((clear) => areNearer(ground, clear, -TOUCHING)) && doorstepsOf(standsAt(spot)).every(isFree);
        };
        const at = (exactly ? [wanted] : spotsFor(piece, wanted, turn, seating)).find(fits);
        if (!at) return false;
        const added = standsAt(at);
        if (!requirements.every((keeps) => keeps({ width, depth, plan, obstacles }, added))) return false;
        pieces.push({ propId: piece.id, at, turn });
        taken.push(groundOf(piece, at, turn));
        keepClear.push(...doorstepsOf(added));
        obstacles.push(...added);
        return true;
      };
      const site: PlacementSite = { width, depth, prop, lineStart: propOf(prop.lineStart) ?? null, plan, random, gap: PIECE_GAP, seating, put };
      place(site, rollBetween(random, rule.count.min, rule.count.max));
    }
    const houses = pieces.flatMap((piece) => {
      const house = propOf(piece.propId)?.house;
      return house ? [{ house, piece }] : [];
    });
    const floors = houses.flatMap(({ house, piece }) => floorsOf(house, piece));
    const stairs = houses.flatMap(({ house, piece }) => stairsOf(house, piece));
    return { terrainId: terrain.id, width, depth, soil: terrain.soil, ground: terrain.ground, mood: terrain.mood, surfaces: plan.surfaces, pieces, obstacles, floors, stairs, deployment: plan.deployment };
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
