import { battlefieldProblems } from "../application/battle/battlefieldCheck";
import type { Board } from "../domain/battle/board";
import type { BoardGenerator } from "../domain/battle/ports/boardMaking";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { Theme } from "../domain/model/theme";
import type { BattlefieldContent, FieldSize, TerrainType } from "../domain/model/battlefield";
import { HexGround } from "../rules/battle/hexGround";
import { HexLattice, roomForHexes } from "../rules/battle/hexLattice";
import { HexSeating } from "../rules/battle/hexSeating";
import { HexSpace } from "../rules/battle/hexSpace";
import { FreeSeating } from "../rules/battle/free/freeSeating";
import { FreeSpace } from "../rules/battle/free/freeSpace";
import type { Growth } from "../rules/battlefield/grownTerrain";
import { BY_AREA, BY_RIM, BY_ROW, BY_WIDTH, NO_MORE, grownTerrain } from "../rules/battlefield/grownTerrain";
import type { BoardMakers } from "../rules/battlefield/layoutBoardGenerator";
import { LayoutBoardGenerator } from "../rules/battlefield/layoutBoardGenerator";
import { APPROACH_LAYOUT, CAVE_LAYOUT, OPEN_LAYOUT, SQUARE_LAYOUT, STREET_LAYOUT } from "../rules/battlefield/layouts";
import { across, clusters, edges, farSide, rows, scatter } from "../rules/battlefield/placements";
import { waysAcross } from "../rules/battlefield/waysAcross";

/** The board layouts terrain types may name. */
const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, square: SQUARE_LAYOUT, cave: CAVE_LAYOUT, approach: APPROACH_LAYOUT };
/** The ways of placing props terrain types may name. */
const PLACEMENTS = { scatter, rows, edges, clusters, across, "far-side": farSide };

/** A layout, and a way of placing, that a terrain type may name. */
export type LayoutName = keyof typeof LAYOUTS;
export type PlacementName = keyof typeof PLACEMENTS;

/** How many more pieces each of them puts down on larger ground. */
const GROWTHS: Readonly<Record<PlacementName, Growth>> = { scatter: BY_AREA, clusters: BY_AREA, rows: BY_ROW, edges: BY_RIM, across: BY_WIDTH, "far-side": NO_MORE };

/** The ground a board is fought on: fighters go anywhere on it, on no cells that anybody sees. */
export const gridOf = (board: Pick<Board, "width" | "depth" | "obstacles"> & Partial<Pick<Board, "floors" | "stairs">>): GridSpace => new FreeSpace(board);
/** How wide the cells are in which a board is asked for its ways across while it is made, in metres: a quarter of the cells, as it is asked for every thing put down, and what they find open is open to fighters. */
const ROUGHLY = 0.6;
/** What every board is made with: what stands on it stands anywhere, turned any way, and there are always ways across. */
const MAKERS: BoardMakers = { layouts: LAYOUTS, placements: PLACEMENTS, requirements: [waysAcross((board) => new FreeSpace(board, ROUGHLY))], seatingOf: () => new FreeSeating() };

/** The cells of ground this large with nothing on it, for whatever draws it. */
export const hexesOver = ({ width, depth }: Pick<Board, "width" | "depth">): GridSpace => new HexSpace({ width, depth, obstacles: [] });

/** The hexes of a board where fighters go from one to the next. */
export const hexGridOf: typeof gridOf = (board) => new HexSpace(board);

/** The same hexes for whoever asks for those of one board again and again as it is made: what they have in common is worked out once. */
function gridsOfOneSize(): typeof gridOf {
  let ground: HexGround | null = null;
  return (board) => {
    if (!ground?.isAsLargeAs(board)) ground = new HexGround(board);
    return new HexSpace(board, ground);
  };
}
/** What stands on such a board fits its hexes. */
const HEX_MAKERS: BoardMakers = { ...MAKERS, requirements: [waysAcross(gridsOfOneSize())], seatingOf: (size) => new HexSeating(new HexLattice(size)) };

/** What is wrong with this content, by what the game can make boards of. */
export function problemsOfBattlefield(battlefield: BattlefieldContent): readonly string[] {
  return battlefieldProblems(battlefield, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)));
}

/** What makes boards from this content, or what is wrong with it: every battle's boards are made the same way. */
export function boardsOf(battlefield: BattlefieldContent): { readonly generator: BoardGenerator } | { readonly problems: readonly string[] } {
  const problems = problemsOfBattlefield(battlefield);
  return problems.length > 0 ? { problems } : { generator: new LayoutBoardGenerator(MAKERS) };
}

/** A terrain made in this size, or in its own without one, as one with something fixed on it always is. Its layout and ways of placing must be ones the game has. */
export function inSize(terrain: TerrainType, size: FieldSize | undefined): TerrainType {
  if (!size || terrain.fixed) return terrain;
  const room = roomForHexes(size);
  const { rowsAlong } = LAYOUTS[terrain.layout as LayoutName].plan(room);
  return grownTerrain(terrain, room, ({ place }) => GROWTHS[place as PlacementName](terrain.size, room, rowsAlong));
}

/** What battles are fought on: the content battlefields are made from, what makes their boards, and the ground each board is to those who fight on it. */
export interface BattleFields {
  readonly battlefield: BattlefieldContent;
  readonly generator: BoardGenerator;
  readonly gridOf: (board: Board) => GridSpace;
}

/** The theme's battlefield content and what makes its boards, once checked. */
export function battlefieldOf(theme: Pick<Theme, "id" | "battlefield">): BattleFields {
  const battlefield = theme.battlefield;
  if (!battlefield || battlefield.terrains.length === 0) throw new Error(`Theme "${theme.id}" has no terrain types`);
  const boards = boardsOf(battlefield);
  if ("problems" in boards) throw new Error(`Theme "${theme.id}" has a broken battlefield:\n${boards.problems.join("\n")}`);
  return { battlefield, generator: boards.generator, gridOf };
}

/** The same for battles on hexes. */
export function hexBattlefieldOf(theme: Pick<Theme, "id" | "battlefield">): BattleFields {
  return { ...battlefieldOf(theme), generator: new LayoutBoardGenerator(HEX_MAKERS), gridOf: hexGridOf };
}
