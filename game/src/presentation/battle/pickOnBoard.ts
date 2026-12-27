import type { Board } from "../../domain/battle/board";
import type { BattleFighter } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { Point } from "../../domain/battle/point";
import type { BodyPart, Picked } from "./boardStage";

/** How high on a fighter their parts are found on the screen, in metres. */
export const PART_HEIGHTS: Readonly<Record<BodyPart, number>> = { chest: 0.9, head: 2.05 };
/** How far from a fighter's chest a click may land and still pick them, in metres as large as they are there: no further than the next cell begins, from however far they are seen. */
const PICK_REACH = 0.55;

/** Where a spot over the board is in the picture, in pixels from its top left, and how many of them a metre takes up there. */
export interface SeenSpot {
  readonly x: number;
  readonly y: number;
  readonly perMetre: number;
}

/** What a picture of a board shows at the spot of a click, whatever draws it. */
export interface UnderClick {
  /** Where a fighter's chest is in the picture; null for one behind the viewer. */
  readonly chestOf: (fighter: BattleFighter) => SeenSpot | null;
  /** The door, or the floor under the roof, that is seen there, if any. */
  readonly house: () => Picked;
  /** The spot of the board there, if any. */
  readonly ground: () => Point | null;
}

/** What a click on the picture of a board means: the fighter nearest to it, or else the door or roof there, or the spot on the board, or nothing. */
export function pickOnBoard(click: { readonly x: number; readonly y: number }, fighters: readonly BattleFighter[], { chestOf, house, ground }: UnderClick): Picked {
  const [nearest] = fighters.filter(isStanding).flatMap((fighter) => {
    const chest = chestOf(fighter);
    const distance = chest ? Math.hypot(chest.x - click.x, chest.y - click.y) : Infinity;
    return chest && distance <= PICK_REACH * chest.perMetre ? [{ fighterId: fighter.id, distance }] : [];
  }).toSorted((one, other) => one.distance - other.distance);
  if (nearest) return { fighterId: nearest.fighterId };
  const onHouse = house();
  if (onHouse) return onHouse;
  const at = ground();
  return at && { ground: at };
}

/** This spot of the ground, if it is on the board. */
export function onBoard(at: Point | null, board: Board | null): Point | null {
  return at && board && at.x >= 0 && at.z >= 0 && at.x <= board.width && at.z <= board.depth ? at : null;
}
