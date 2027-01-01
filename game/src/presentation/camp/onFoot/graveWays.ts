import type { Room } from "../../battle/room/room";
import { between } from "../../battle/room/room";
import type { Graveyard } from "../road/graveyard";
import type { Standing } from "../road/ground";
import { besideOf } from "../road/ground";
import { openRoom } from "./inTheWay";
import { FREE } from "./rooms";
import { BY_STRETCHER, upToTheGrave } from "./routes";
import { FROM_ITS_MIDDLE } from "./stretcher";

/** What is in the way of those who carry somebody to their grave once they are where the dead lie, and in which order those go, so that as little can be is. Graves are known by their numbers. */
export class GraveWays {
  private readonly yard: Graveyard;

  constructor(yard: Graveyard) {
    this.yard = yard;
  }

  graveOf(grave: number): Standing {
    return this.yard.graveOf(grave);
  }

  /** All the room those who carry somebody to a grave take there: in front of the graves, up beside this one, and over it. */
  sweptInto(grave: number): Room {
    const at = this.graveOf(grave);
    const [turnsIn, front, beside] = upToTheGrave(this.yard, grave);
    const over = (out: number) => besideOf(at, { x: 0, out, turn: 0 });
    const stretches = [[turnsIn, front], [front, beside], [over(FROM_ITS_MIDDLE.rear), over(-FROM_ITS_MIDDLE.front)]] as const;
    return stretches.flatMap(([from, to]) => BY_STRETCHER.map((slice) => ({ ...slice, from, to })));
  }

  /** Whether whoever or whatever takes this room would be in their way. */
  isInTheWayTo(grave: number, room: Room): boolean {
    return between(this.sweptInto(grave), room) < FREE;
  }

  /** Whether an open grave is, with the earth beside it. */
  isOpenInTheWayTo(grave: number, open: number): boolean {
    return open !== grave && this.isInTheWayTo(grave, openRoom(this.graveOf(open)));
  }

  /** Which of these graves is the furthest from where everybody comes in; none of none. */
  furthestIn(graves: readonly number[]): number | undefined {
    const comesBy = (grave: number) => Math.abs(this.graveOf(grave).x - this.yard.turnsIn(grave).x);
    return graves.toSorted((one, other) => comesBy(other) - comesBy(one))[0];
  }

  /**
   * In which order those are buried who are brought together. Row by row from the back, and in a row from where one comes in
   * on: those bound for the next grave then still go by in front as the priest blesses whoever lies in this one. But where the
   * earth out of a grave would lie in another's way, that other one comes first, and this grave is dug only after it.
   */
  inTurn(graves: readonly number[]): readonly number[] {
    const all = graves.toSorted((one, other) => this.yard.fromTheBack(one, other));
    const next = all.find((grave) => !all.some((other) => this.isOpenInTheWayTo(other, grave))) ?? all[0];
    return next === undefined ? [] : [next, ...this.inTurn(all.filter((grave) => grave !== next))];
  }
}
