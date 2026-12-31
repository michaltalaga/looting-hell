import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../src/presentation/battle/room/room";
import { inTurn, isInTheWayTo, isOpenInTheWayTo } from "../../../../../src/presentation/camp/onFoot/graveWays";
import { roomThere } from "../../../../../src/presentation/camp/onFoot/rooms";
import { graveOf, layCemetery } from "../../../../../src/presentation/camp/road/cemetery";
import { besideOf } from "../../../../../src/presentation/camp/road/ground";

/** All graves there may ever be, by their numbers. */
const ALL = Array.from({ length: 1000 }, (_, dead) => dead).slice(0, Array.from({ length: 1000 }, (_, dead) => dead).find((dead) => layCemetery(dead).next === null));
/** So many lie side by side. */
const ROW = 5;
const row = ALL.slice(0, ROW).toSorted((one, other) => graveOf(other).x - graveOf(one).x);
const beside = (x: number, out: number) => roomThere(roundRoom(0.25, 1.8), besideOf(graveOf(0), { x, out, turn: 0 }));

describe("the ways the dead are carried to their graves", () => {
  it("are past whoever stands to the left of the grave or further to its right, not past whoever stands beside it, at it or before the row", () => {
    expect([beside(-1.6, 0), beside(2.2, 0)].map((room) => isInTheWayTo(0, room))).toEqual([false, false]);
    expect([beside(0.9, 0.5), beside(0, -1), beside(0.9, 4)].map((room) => isInTheWayTo(0, room))).toEqual([true, true, true]);
  });

  it("lead past the open grave on the right, whose earth is in the way, but not past the one on the left", () => {
    for (const [index, right] of row.slice(0, -1).entries()) {
      const left = row[index + 1]!;
      expect([isOpenInTheWayTo(left, right), isOpenInTheWayTo(right, left)]).toEqual([true, false]);
    }
  });

  it("are clear of each other's graves for any two who die one after another, and for the first three of a row", () => {
    const areClear = (...graves: readonly number[]) => !graves.some((to) => graves.some((open) => isOpenInTheWayTo(to, open) && isOpenInTheWayTo(open, to)));
    const wait = (...graves: readonly number[]) => {
      const turns = inTurn(graves);
      return turns.some((to, nth) => turns.some((open, other) => other !== nth && isOpenInTheWayTo(to, open)));
    };
    for (const grave of ALL.slice(1)) {
      expect(areClear(grave - 1, grave)).toBe(true);
      expect(wait(grave - 1, grave), `${grave - 1} and ${grave}`).toBe(false);
    }
    for (const first of ALL.filter((grave) => grave % ROW === 0)) expect(wait(first, first + 1, first + 2)).toBe(false);
  });
});

describe("whose turn it is", () => {
  it("is each of them once", () => {
    for (const count of [0, 1, 4, 11]) expect(inTurn(ALL.slice(3, 3 + count)).toSorted((one, other) => one - other)).toEqual(ALL.slice(3, 3 + count));
  });

  it("is whoever's way the earth of another's grave would be in, before that one: of two side by side the one on the left", () => {
    for (const [index, right] of row.slice(0, -1).entries()) expect(inTurn([right, row[index + 1]!])).toEqual([row[index + 1], right]);
  });

  it("is otherwise the one at the back, and in a row the one to the right", () => {
    const [middle, farLeft, farRight] = [0, 1, 2];
    expect(inTurn([farLeft, middle, farRight])).toEqual([farRight, middle, farLeft]);
    expect(inTurn([ROW, ROW - 1])).toEqual([ROW - 1, ROW]);
  });
});
