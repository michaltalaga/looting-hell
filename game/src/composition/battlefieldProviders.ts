import { battlefieldProblems } from "../application/battle/battlefieldCheck";
import type { Board } from "../domain/battle/board";
import type { BoardGenerator } from "../domain/battle/ports/boardMaking";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { Theme } from "../domain/model/theme";
import type { BattlefieldContent, FieldSize, TerrainType } from "../domain/model/battlefield";
import { HexLattice, roomForHexes } from "../rules/battle/hexLattice";
import { HexSeating } from "../rules/battle/hexSeating";
import { HexSpace } from "../rules/battle/hexSpace";
import type { Growth } from "../rules/battlefield/grownTerrain";
import { BY_AREA, BY_RIM, BY_ROW, BY_WIDTH, grownTerrain } from "../rules/battlefield/grownTerrain";
import type { BoardMakers } from "../rules/battlefield/layoutBoardGenerator";
import { LayoutBoardGenerator } from "../rules/battlefield/layoutBoardGenerator";
import { CAVE_LAYOUT, OPEN_LAYOUT, SQUARE_LAYOUT, STREET_LAYOUT } from "../rules/battlefield/layouts";
import { across, clusters, edges, rows, scatter } from "../rules/battlefield/placements";
import { waysAcross } from "../rules/battlefield/waysAcross";

/** The board layouts terrain types may name. */
const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, square: SQUARE_LAYOUT, cave: CAVE_LAYOUT };
/** The ways of placing props terrain types may name. */
const PLACEMENTS = { scatter, rows, edges, clusters, across };

/** A layout, and a way of placing, that a terrain type may name. */
export type LayoutName = keyof typeof LAYOUTS;
export type PlacementName = keyof typeof PLACEMENTS;

/** How many more pieces each of them puts down on larger ground. */
const GROWTHS: Readonly<Record<PlacementName, Growth>> = { scatter: BY_AREA, clusters: BY_AREA, rows: BY_ROW, edges: BY_RIM, across: BY_WIDTH };

/** The cells a board is fought on: the same ones its ways across are found in while it is made. */
export const gridOf = (board: Pick<Board, "width" | "depth" | "obstacles"> & Partial<Pick<Board, "floors" | "stairs">>): GridSpace => new HexSpace(board);

/** What every board is made with: what stands on it fits its cells, and there are always ways across. */
const MAKERS: BoardMakers = { layouts: LAYOUTS, placements: PLACEMENTS, requirements: [waysAcross(gridOf)], seatingOf: (size) => new HexSeating(new HexLattice(size)) };

/** What is wrong with this content, by what the game can make boards of. */
export function problemsOfBattlefield(battlefield: BattlefieldContent): readonly string[] {
  return battlefieldProblems(battlefield, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)));
}

/** What makes boards from this content, or what is wrong with it: every battle's boards are made the same way. */
export function boardsOf(battlefield: BattlefieldContent): { readonly generator: BoardGenerator } | { readonly problems: readonly string[] } {
  const problems = problemsOfBattlefield(battlefield);
  return problems.length > 0 ? { problems } : { generator: new LayoutBoardGenerator(MAKERS) };
}

/** A terrain made in this size, or in its own without one. Its layout and ways of placing must be ones the game has. */
export function inSize(terrain: TerrainType, size: FieldSize | undefined): TerrainType {
  if (!size) return terrain;
  const room = roomForHexes(size);
  const { rowsAlong } = LAYOUTS[terrain.layout as LayoutName].plan(room);
  return grownTerrain(terrain, room, ({ place }) => GROWTHS[place as PlacementName](terrain.size, room, rowsAlong));
}

/** What battles are fought on: the content battlefields are made from, what makes their boards, and the cells each board is fought on. */
export interface BattleFields {
  readonly battlefield: BattlefieldContent;
  readonly generator: BoardGenerator;
  readonly gridOf: (board: Board) => GridSpace;
}

/** The theme's battlefield content and what makes its boards, once checked. */
export function battlefieldOf(theme: Theme): BattleFields {
  const battlefield = theme.battlefield;
  if (!battlefield || battlefield.terrains.length === 0) throw new Error(`Theme "${theme.id}" has no terrain types`);
  const boards = boardsOf(battlefield);
  if ("problems" in boards) throw new Error(`Theme "${theme.id}" has a broken battlefield:\n${boards.problems.join("\n")}`);
  return { battlefield, generator: boards.generator, gridOf };
}
