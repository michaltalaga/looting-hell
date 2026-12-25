import type { Board, Obstacle, QuarterTurns, SceneryPiece } from "../../domain/battle/board";
import { obstacleOf } from "../../domain/battle/board";
import type { BoardGenerator, BoardLayout, BoardRequirement, Placement, PlacementSite } from "../../domain/battle/ports/boardMaking";
import type { Area, Point } from "../../domain/battle/point";
import type { PropDefinition, TerrainType } from "../../domain/model/battlefield";
import type { RandomSource } from "../../domain/ports/randomSource";
import { rollBetween } from "../../domain/ports/randomSource";

/** Metres kept free round every piece, so pieces never touch and fighters can often pass between. */
const PIECE_GAP = 0.3;
/** How far pieces may overlap and still only touch: less than anyone sees, more than sums in floating point are off by. */
const TOUCHING = 1e-6;

/**
 * Makes a board from a terrain type: its layout plans the board's shape, then each prop rule's
 * placement puts its pieces down, but none that would break what every board must keep. Layouts and
 * placements are providers, found by the names the terrain gives, and the requirements are a list, so a
 * new one of any is new code registered in the composition root.
 */
export class LayoutBoardGenerator implements BoardGenerator {
  private readonly layouts: Readonly<Record<string, BoardLayout>>;
  private readonly placements: Readonly<Record<string, Placement>>;
  private readonly requirements: readonly BoardRequirement[];

  constructor(layouts: Readonly<Record<string, BoardLayout>>, placements: Readonly<Record<string, Placement>>, requirements: readonly BoardRequirement[]) {
    this.layouts = layouts;
    this.placements = placements;
    this.requirements = requirements;
  }

  generate(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource): Board {
    const layout = this.layouts[terrain.layout];
    if (!layout) throw new Error(`Terrain "${terrain.id}" has an unknown layout "${terrain.layout}"`);
    const { width, depth } = terrain.size;
    const plan = layout.plan(terrain.size);
    const keepClear = [...plan.clear, ...plan.deployment];
    const propOf = (id: string | null | undefined) => props.find((candidate) => candidate.id === id);
    const pieces: SceneryPiece[] = [];
    const obstacles: Obstacle[] = [];
    for (const rule of terrain.props) {
      const prop = propOf(rule.prop);
      const place = this.placements[rule.place];
      if (!prop) throw new Error(`Terrain "${terrain.id}" names an unknown prop "${rule.prop}"`);
      if (!place) throw new Error(`Terrain "${terrain.id}" places "${rule.prop}" in an unknown way "${rule.place}"`);
      const put = (at: Point, turn: QuarterTurns, room = PIECE_GAP, piece = prop): boolean => {
        const obstacle = obstacleOf(piece, at, turn);
        const { area } = obstacle;
        if (!within(area, width, depth) || keepClear.some((clear) => overlaps(area, clear)) || obstacles.some((taken) => overlaps(grown(area, room - TOUCHING), taken.area))) return false;
        if (!this.requirements.every((keeps) => keeps({ width, depth, plan, obstacles }, obstacle))) return false;
        pieces.push({ propId: piece.id, at, turn });
        obstacles.push(obstacle);
        return true;
      };
      const site: PlacementSite = { width, depth, prop, lineStart: propOf(prop.lineStart) ?? null, plan, random, gap: PIECE_GAP, put };
      place(site, rollBetween(random, rule.count.min, rule.count.max));
    }
    return { terrainId: terrain.id, width, depth, soil: terrain.soil, ground: terrain.ground, mood: terrain.mood, surfaces: plan.surfaces, pieces, obstacles, deployment: plan.deployment };
  }
}

function within(area: Area, width: number, depth: number): boolean {
  return area.x0 >= 0 && area.z0 >= 0 && area.x1 <= width && area.z1 <= depth;
}

function overlaps(a: Area, b: Area): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
}

function grown(area: Area, by: number): Area {
  return { x0: area.x0 - by, z0: area.z0 - by, x1: area.x1 + by, z1: area.z1 + by };
}
