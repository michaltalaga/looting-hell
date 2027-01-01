import type { FighterShown } from "../../application/view/battle/battlePicture";
import type { BoardPicture } from "../../application/view/battle/boardPicture";
import type { Point } from "../../domain/battle/point";
import type { BodyPart, Picked } from "./boardStage";
import { fighterUnder } from "./fighterUnder";
import type { SeenThing } from "./thingUnder";
import { thingUnder } from "./thingUnder";
import type { SeenAt } from "./uprightUnder";

/** How high on a fighter their parts are found on the screen, in metres. */
export const PART_HEIGHTS: Readonly<Record<BodyPart, number>> = { chest: 0.9, head: 2.05 };

/** Where a spot over the board is in the picture, in pixels from its top left, and how many of them a metre takes up there. */
export interface SeenSpot {
  readonly x: number;
  readonly y: number;
  readonly perMetre: number;
}

/** What a picture of a board shows at the spot of a click, whatever draws it. */
export interface UnderClick {
  readonly seenAt: SeenAt;
  /** The door, the floor under the roof or what is to be broken down, whichever is seen there, if any. */
  readonly scenery: () => Picked;
  /** What lies in view to be taken up. */
  readonly things: readonly SeenThing[];
  /** The ground there, beyond the board's edges too, if any. */
  readonly ground: () => Point | null;
  readonly board: BoardPicture | null;
}

/** What a click on the picture of a board means: the fighter seen there or standing there, or else the door, roof or barrier there, or where the thing lies that is seen there, or the spot on the board, or nothing. */
export function pickOnBoard(click: { readonly x: number; readonly y: number }, fighters: readonly FighterShown[], { seenAt, scenery, things, ground, board }: UnderClick): Picked {
  const at = ground();
  const fighterId = fighterUnder(click, at, fighters, seenAt);
  if (fighterId !== null) return { fighterId };
  const onScenery = scenery();
  if (onScenery) return onScenery;
  const spot = thingUnder(click, things, seenAt) ?? onBoard(at, board);
  return spot && { ground: spot };
}

/** This spot of the ground, if it is on the board. */
export function onBoard(at: Point | null, board: BoardPicture | null): Point | null {
  return at && board && at.x >= 0 && at.z >= 0 && at.x <= board.width && at.z <= board.depth ? at : null;
}
