import type { Board, SceneryPiece } from "../../domain/battle/board";
import { floorsOf } from "../../domain/battle/board";
import type { Door } from "../../domain/battle/doors";
import { doorsOf } from "../../domain/battle/doors";
import type { Footprint } from "../../domain/battle/footprint";
import { areNearer } from "../../domain/battle/footprint";
import type { PropDefinition, PropHouse } from "../../domain/model/battlefield";

/** A house fighters go into, as it stands on a board. */
export interface StandingHouse {
  readonly house: PropHouse;
  readonly piece: SceneryPiece;
  /** The floors of its storeys, the one on the ground first. */
  readonly floors: readonly Footprint[];
  /** The ground inside it. */
  readonly floor: Footprint;
  readonly doors: readonly Door[];
}

/** The houses on a board that fighters go into. */
export function housesOn(board: Pick<Board, "pieces" | "obstacles">, props: readonly PropDefinition[]): readonly StandingHouse[] {
  const doors = doorsOf(board);
  return board.pieces.flatMap((piece): StandingHouse[] => {
    const house = props.find(({ id }) => id === piece.propId)?.house;
    if (!house) return [];
    const floors = floorsOf(house, piece);
    const floor = floors[0] as Footprint;
    return [{ house, piece, floors, floor, doors: doors.filter(({ ground }) => areNearer(floor, ground, 0)) }];
  });
}
