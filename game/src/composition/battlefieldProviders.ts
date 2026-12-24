import { battlefieldProblems } from "../application/battle/battlefieldCheck";
import type { BoardGenerator } from "../domain/battle/ports/boardMaking";
import type { Theme } from "../domain/model/theme";
import type { BattlefieldContent } from "../domain/model/battlefield";
import { LayoutBoardGenerator } from "../rules/battlefield/layoutBoardGenerator";
import { CAVE_LAYOUT, OPEN_LAYOUT, SQUARE_LAYOUT, STREET_LAYOUT } from "../rules/battlefield/layouts";
import { across, clusters, edges, rows, scatter } from "../rules/battlefield/placements";

/** The board layouts terrain types may name. */
const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, square: SQUARE_LAYOUT, cave: CAVE_LAYOUT };
/** The ways of placing props terrain types may name. */
const PLACEMENTS = { scatter, rows, edges, clusters, across };

/** What makes boards from this content, or what is wrong with it: every battle's boards are made the same way. */
export function boardsOf(battlefield: BattlefieldContent): { readonly generator: BoardGenerator } | { readonly problems: readonly string[] } {
  const problems = battlefieldProblems(battlefield, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)));
  return problems.length > 0 ? { problems } : { generator: new LayoutBoardGenerator(LAYOUTS, PLACEMENTS) };
}

/** The theme's battlefield content and what makes its boards, once checked. */
export function battlefieldOf(theme: Theme): { readonly battlefield: BattlefieldContent; readonly generator: BoardGenerator } {
  const battlefield = theme.battlefield;
  if (!battlefield || battlefield.terrains.length === 0) throw new Error(`Theme "${theme.id}" has no terrain types`);
  const boards = boardsOf(battlefield);
  if ("problems" in boards) throw new Error(`Theme "${theme.id}" has a broken battlefield:\n${boards.problems.join("\n")}`);
  return { battlefield, generator: boards.generator };
}
