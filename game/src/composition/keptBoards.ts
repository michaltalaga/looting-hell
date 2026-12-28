import type { Board } from "../domain/battle/board";
import type { GridSpace } from "../domain/battle/ports/gridSpace";
import type { Theme } from "../domain/model/theme";
import type { TerrainType } from "../domain/model/battlefield";
import { rollBetween } from "../domain/ports/randomSource";
import { SeededRandom } from "../infrastructure/random/seededRandom";
import type { BattleFields } from "./battlefieldProviders";
import { battlefieldOf } from "./battlefieldProviders";

/** How many boards there are of each kind of battlefield in each size: enough that no single one decides how a mission goes. */
const BOARDS_OF_A_KIND = 8;

/**
 * A theme's battlefields for whoever fights hundreds of battles on them: a number of boards of each kind, made as they are first
 * needed and fought on again and again, as making one takes longer than most battles on it. They are the same ones every time,
 * wherever they are made, so the same dice still give the same battle.
 */
export function keptBoards(theme: Theme, count = BOARDS_OF_A_KIND): BattleFields {
  const { battlefield, generator, gridOf } = battlefieldOf(theme);
  const boards = new Map<string, Board>();
  const grids = new Map<Board, GridSpace>();
  return {
    battlefield,
    generator: {
      generate(terrain, props, random) {
        const which = rollBetween(random, 1, count);
        const name = `${kindOf(terrain)} ${which}`;
        const board = boards.get(name) ?? generator.generate(terrain, props, new SeededRandom(which));
        boards.set(name, board);
        return board;
      },
    },
    gridOf(board) {
      const grid = grids.get(board) ?? gridOf(board);
      grids.set(board, grid);
      return grid;
    },
  };
}

const kindOf = ({ id, size }: TerrainType) => `${id} ${size.width} ${size.depth}`;
