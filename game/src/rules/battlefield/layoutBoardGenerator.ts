import type { Board } from "../../domain/battle/board";
import { floorsOf, stairsOf } from "../../domain/battle/board";
import type { BoardGenerator, BoardLayout, BoardRequirement, Placement, PlacementSite, PutWays } from "../../domain/battle/ports/boardMaking";
import type { Seating } from "../../domain/battle/ports/seating";
import type { Area, Point } from "../../domain/battle/point";
import type { PropDefinition, PropRule, TerrainType } from "../../domain/model/battlefield";
import type { RandomSource } from "../../domain/ports/randomSource";
import { rollBetween } from "../../domain/ports/randomSource";
import { BoardInMaking, PIECE_GAP } from "./boardInMaking";
import { fixedPlan } from "./fixedPlan";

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
 * Makes a board from a terrain type: its layout plans the board's shape and what is fixed on it stands in its place, then each
 * prop rule's placement puts its pieces down where they fit the board's cells, but none that would break what every board must keep.
 */
export class LayoutBoardGenerator implements BoardGenerator {
  private readonly makers: BoardMakers;

  constructor(makers: BoardMakers) {
    this.makers = makers;
  }

  generate(terrain: TerrainType, props: readonly PropDefinition[], random: RandomSource): Board {
    const { layouts, placements, requirements } = this.makers;
    const { id: terrainId, size, fixed, soil, ground, mood, firstSight } = terrain;
    const layout = layouts[terrain.layout];
    if (!layout) throw new Error(`Terrain "${terrainId}" has an unknown layout "${terrain.layout}"`);
    const laidOut = layout.plan(size);
    const plan = fixed ? fixedPlan(laidOut, fixed) : laidOut;
    const seating = this.makers.seatingOf(size);
    const board = new BoardInMaking({ size, plan, requirements, seating });
    const propOf = (id: string): PropDefinition => {
      const prop = props.find((candidate) => candidate.id === id);
      if (!prop) throw new Error(`Terrain "${terrainId}" names an unknown prop "${id}"`);
      return prop;
    };
    const follow = (rule: PropRule, on: Area) => {
      const prop = propOf(rule.prop);
      const place = placements[rule.place];
      if (!place) throw new Error(`Terrain "${terrainId}" places "${rule.prop}" in an unknown way "${rule.place}"`);
      const put = (at: Point, turn: number, ways: PutWays = {}) => board.put(ways.prop ?? prop, at, turn, on, ways);
      const site: PlacementSite = { ...size, ground: on, prop, lineStart: prop.lineStart ? propOf(prop.lineStart) : null, plan, random, gap: PIECE_GAP, seating, put };
      place(site, rollBetween(random, rule.count.min, rule.count.max));
    };
    for (const { prop, at, turn } of fixed?.landmarks ?? []) board.stand(propOf(prop), at, turn);
    for (const patch of fixed?.patches ?? []) for (const rule of patch.props) follow(rule, patch.area);
    for (const rule of terrain.props) follow(rule, { x0: 0, z0: 0, x1: size.width, z1: size.depth });
    const { pieces, obstacles } = board;
    const houses = pieces.flatMap((piece) => {
      const { house } = propOf(piece.propId);
      return house ? [{ house, piece }] : [];
    });
    const floors = houses.flatMap(({ house, piece }) => floorsOf(house, piece));
    const stairs = houses.flatMap(({ house, piece }) => stairsOf(house, piece));
    return { terrainId, ...size, soil, ground, mood, ...(firstSight ? { firstSight } : {}), surfaces: plan.surfaces, pieces, obstacles, floors, stairs, deployment: plan.deployment };
  }
}
