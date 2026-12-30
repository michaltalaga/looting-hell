import type { BoardPlan } from "../../domain/battle/ports/boardMaking";
import type { FieldRoom, PropRule, TerrainType } from "../../domain/model/battlefield";

/** How many times as many pieces a way of placing them puts down on ground of another size, for a board to look as full as before. */
export type Growth = (before: FieldRoom, after: FieldRoom, rowsAlong: BoardPlan["rowsAlong"]) => number;

/** Pieces spread over the whole ground. */
export const BY_AREA: Growth = (before, after) => (after.width * after.depth) / (before.width * before.depth);
/** Pieces round the edges. */
export const BY_RIM: Growth = (before, after) => (after.width + after.depth) / (before.width + before.depth);
/** Pieces in rows, along whichever side the layout's rows run. */
export const BY_ROW: Growth = (before, after, rowsAlong) => after[rowsAlong] / before[rowsAlong];
/** Pieces in a line from west to east. */
export const BY_WIDTH: Growth = (before, after) => after.width / before.width;
/** Pieces of which there are as many on any ground, such as those at its far side. */
export const NO_MORE: Growth = () => 1;

/** A terrain made in another size: as full of props as in its own, but with no second one of what it has only one of, such as an altar. */
export function grownTerrain(terrain: TerrainType, size: FieldRoom, growthOf: (rule: PropRule) => number): TerrainType {
  const props = terrain.props.map((rule) => {
    if (rule.count.max <= 1) return rule;
    const growth = growthOf(rule);
    return { ...rule, count: { min: Math.round(rule.count.min * growth), max: Math.round(rule.count.max * growth) } };
  });
  return { ...terrain, size, props };
}
