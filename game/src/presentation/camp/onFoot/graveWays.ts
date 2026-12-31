import type { Room } from "../../battle/room/room";
import { between } from "../../battle/room/room";
import { fromTheBack, graveOf } from "../road/cemetery";
import { besideOf } from "../road/ground";
import { openRoom } from "./inTheWay";
import { FREE } from "./rooms";
import { BY_STRETCHER, intoTheCemetery } from "./routes";
import { FROM_ITS_MIDDLE } from "./stretcher";

// What is in the way of those who carry somebody to their grave once they are at the cemetery, and in which order the dead go, so that as little as can be is. Graves are known by their numbers.

/** All the room those who carry somebody to a grave take there: in front of the graves, up beside this one, and over it. */
export function sweptInto(grave: number): Room {
  const at = graveOf(grave);
  const [gate, front, beside] = intoTheCemetery(at);
  const over = (out: number) => besideOf(at, { x: 0, out, turn: 0 });
  const stretches = [[gate, front], [front, beside], [over(FROM_ITS_MIDDLE.rear), over(-FROM_ITS_MIDDLE.front)]] as const;
  return stretches.flatMap(([from, to]) => BY_STRETCHER.map((slice) => ({ ...slice, from, to })));
}

/** Whether whoever or whatever takes this room would be in their way. */
export const isInTheWayTo = (grave: number, room: Room): boolean => between(sweptInto(grave), room) < FREE;

/** Whether an open grave is, with the earth beside it. */
export const isOpenInTheWayTo = (grave: number, open: number): boolean => open !== grave && isInTheWayTo(grave, openRoom(graveOf(open)));

/**
 * In which order those are buried who are brought together. Row by row from the back, and in a row from its right end on:
 * those bound for the next grave then still go by in front as the priest blesses whoever lies in this one. But where the
 * earth out of a grave would lie in another's way, that other one comes first, and this grave is dug only after it.
 */
export function inTurn(graves: readonly number[]): readonly number[] {
  const all = graves.toSorted(fromTheBack);
  const next = all.find((grave) => !all.some((other) => isOpenInTheWayTo(other, grave))) ?? all[0];
  return next === undefined ? [] : [next, ...inTurn(all.filter((grave) => grave !== next))];
}
