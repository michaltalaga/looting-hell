import type { Board, Obstacle, SceneryPiece } from "../../domain/battle/board";
import { obstacleOf } from "../../domain/battle/board";
import type { Footprint } from "../../domain/battle/footprint";
import { areNearer, cornersOf, footprintOver } from "../../domain/battle/footprint";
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
    const obstacles: Obstacle[] = [];
    for (const rule of terrain.props) {
      const prop = propOf(rule.prop);
      const place = placements[rule.place];
      if (!prop) throw new Error(`Terrain "${terrain.id}" names an unknown prop "${rule.prop}"`);
      if (!place) throw new Error(`Terrain "${terrain.id}" places "${rule.prop}" in an unknown way "${rule.place}"`);
      const put = (wanted: Point, turn: number, { room = PIECE_GAP, prop: piece = prop, exactly = false }: PutWays = {}): boolean => {
        const fits = ({ footprint }: Obstacle) => isWithin(footprint, width, depth) && !keepClear.some((clear) => areNearer(footprint, clear, -TOUCHING)) && !obstacles.some((taken) => areNearer(footprint, taken.footprint, room - TOUCHING));
        const at = (exactly ? [wanted] : spotsFor(piece, wanted, turn, seating)).find((spot) => fits(obstacleOf(piece, spot, turn)));
        if (!at) return false;
        const obstacle = obstacleOf(piece, at, turn);
        if (!requirements.every((keeps) => keeps({ width, depth, plan, obstacles }, obstacle))) return false;
        pieces.push({ propId: piece.id, at, turn });
        obstacles.push(obstacle);
        return true;
      };
      const site: PlacementSite = { width, depth, prop, lineStart: propOf(prop.lineStart) ?? null, plan, random, gap: PIECE_GAP, seating, put };
      place(site, rollBetween(random, rule.count.min, rule.count.max));
    }
    return { terrainId: terrain.id, width, depth, soil: terrain.soil, ground: terrain.ground, mood: terrain.mood, surfaces: plan.surfaces, pieces, obstacles, deployment: plan.deployment };
  }
}

/** Where a piece may stand near a spot, the best first: where it fits the cells, or right there when it blocks nobody. */
function spotsFor(prop: PropDefinition, wanted: Point, turn: number, seating: Seating): readonly Point[] {
  const { footing } = obstacleOf(prop, wanted, turn);
  if (!footing) return [wanted];
  return seating.seats(footing).map((seat) => ({ x: wanted.x + seat.at.x - footing.at.x, z: wanted.z + seat.at.z - footing.at.z }));
}

function isWithin(footprint: Footprint, width: number, depth: number): boolean {
  return cornersOf(footprint).every(({ x, z }) => x >= -TOUCHING && z >= -TOUCHING && x <= width + TOUCHING && z <= depth + TOUCHING);
}
