import type { Board } from "../../../../domain/battle/board";
import { floorsOf } from "../../../../domain/battle/board";
import { doorsOf } from "../../../../domain/battle/doors";
import type { Footprint } from "../../../../domain/battle/footprint";
import { areNearer } from "../../../../domain/battle/footprint";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { BoardPicture, HouseShown } from "../../../view/battle/boardPicture";

/** The boards already known as they are drawn, for each list of props. */
const known = new WeakMap<readonly PropDefinition[], WeakMap<Board, BoardPicture>>();

/** A board as it is drawn, with these props on it: the same one each time it is asked for. */
export function boardShown(board: Board, props: readonly PropDefinition[]): BoardPicture {
  const withThese = known.get(props) ?? new WeakMap<Board, BoardPicture>();
  known.set(props, withThese);
  const shown = withThese.get(board) ?? pictureOf(board, props);
  withThese.set(board, shown);
  return shown;
}

function pictureOf(board: Board, props: readonly PropDefinition[]): BoardPicture {
  const { terrainId, width, depth, soil, mood, firstSight, surfaces, pieces, obstacles, floors, stairs, deployment } = board;
  return { terrainId, width, depth, soil, mood, ...(firstSight ? { firstSight } : {}), surfaces, pieces, obstacles, floors, stairs, houses: housesOn(board, props), comeInAt: deployment[0] ?? null };
}

/** The houses on a board that fighters go into. */
function housesOn(board: Pick<Board, "pieces" | "obstacles">, props: readonly PropDefinition[]): readonly HouseShown[] {
  const doors = doorsOf(board);
  return board.pieces.flatMap((piece): HouseShown[] => {
    const look = props.find(({ id }) => id === piece.propId)?.house;
    if (!look) return [];
    const floors = floorsOf(look, piece);
    const floor = floors[0] as Footprint;
    return [{ look, piece, floors, floor, doors: doors.filter(({ ground }) => areNearer(floor, ground, 0)) }];
  });
}
