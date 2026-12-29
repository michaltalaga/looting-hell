import { describe, expect, it } from "vitest";
import type { FighterShown } from "../../../../src/application/view/battle/battlePicture";
import type { Point } from "../../../../src/domain/battle/point";
import type { Level } from "../../../../src/domain/battle/storeys";
import type { Turned } from "../../../../src/presentation/battle/shownStorey";
import { ROOFS, ShownStorey, turnsOf } from "../../../../src/presentation/battle/shownStorey";
import { housesIn } from "../../../../src/presentation/battle/storeysInView";
import { shownBoard, shownFighter } from "../../support/battleShown";
import { housed, TALL_HOUSE } from "../../support/houses";

/** A house with an upper floor and a cellar, and one with neither far from it. */
const [tall, low] = [housed({ width: 60 }, TALL_HOUSE), housed({ width: 20 })];
const board = { ...tall.board, floors: [...tall.board.floors, ...low.board.floors] };
const [TALL, LOW] = housesIn(board).map(({ floors }) => floors[0]!) as [typeof board.floors[number], typeof board.floors[number]];
const inTall = (level: Level, id = "one") => shownFighter(id, "south", { at: tall.at(0.5, 0, level) });
const inLow = (id: string) => shownFighter(id, "north", { at: low.at(0.5, 0) });
const outside = (id = "one", at: Point = tall.at(6.5, 0)) => shownFighter(id, "south", { at });

/** What is shown once these are picked and those in sight besides: the storey looked at, and the storeys the two houses are open to. */
function look(shown: ShownStorey, picked: readonly FighterShown[], others: readonly FighterShown[] = []) {
  shown.follow(picked);
  const view = shown.inView(board, [...picked, ...others]);
  return { level: view.level, open: [view.openTo(TALL), view.openTo(LOW)] };
}

describe("what of the houses is shown", () => {
  it("can be turned to their roofs and to each storey they have, from the top down, and to nothing without houses", () => {
    expect(turnsOf(board)).toEqual([ROOFS, 1, 0, -1]);
    expect(turnsOf(low.board)).toEqual([ROOFS, 0]);
    expect(turnsOf(shownBoard({}))).toEqual([]);
  });

  it("is each house whole, but for the storey of whoever is in it", () => {
    const shown = new ShownStorey();
    expect(look(shown, [outside()])).toEqual({ level: 0, open: [null, null] });
    expect(shown.turned).toBe(ROOFS);
    for (const level of [0, 1] as const) {
      expect(look(shown, [inTall(level)])).toEqual({ level, open: [level, null] });
      expect(shown.turned).toBe(level);
    }
    // From a cellar nothing over the ground is seen, so all of them show.
    expect(look(shown, [inTall(-1)])).toEqual({ level: -1, open: [-1, null] });
  });

  it("opens to an enemy in sight on any floor, though nobody picked is in there: the highest, if there are several", () => {
    const shown = new ShownStorey();
    const picked = [outside()];
    expect(look(shown, picked, [inTall(1, "foe"), inLow("other")])).toEqual({ level: 0, open: [1, 0] });
    expect(look(shown, picked, [inTall(1, "foe"), inTall(0, "other")]).open).toEqual([1, null]);
    expect(look(shown, picked, [inTall(0, "foe")]).open).toEqual([0, null]);
    expect(look(shown, picked, [inTall(-1, "foe")]).open).toEqual([0, null]);
    expect(look(shown, picked, [shownFighter("dead", "north", { at: tall.at(0.5, 0), activity: "down", woundsLeft: 0 })]).open).toEqual([null, null]);
    expect(shown.turned).toBe(ROOFS);
  });

  it("opens to those picked before others in the same house, and leaves the storey shown while one of them is on it", () => {
    const shown = new ShownStorey();
    expect(look(shown, [inTall(0)], [inTall(1, "foe")]).open).toEqual([0, null]);
    expect(look(shown, [inTall(1), inTall(0, "two")])).toEqual({ level: 0, open: [0, null] });
    expect(look(shown, [inTall(1), inTall(-1, "two")])).toEqual({ level: 1, open: [1, null] });
    expect(look(shown, [], [inTall(1)]).level).toBe(1);
  });

  it("is turned by hand for all houses at once, to be looked into with nobody in them", () => {
    const shown = new ShownStorey();
    const picked = [outside()];
    look(shown, picked);
    for (const [turned, level, open] of [[0, 0, [0, 0]], [1, 1, [1, null]], [-1, -1, [-1, null]]] as const) {
      shown.turnTo(turned);
      expect(look(shown, picked)).toEqual({ level, open });
      expect(shown.turned).toBe(turned);
    }
  });

  it("goes back to opening by itself at the roofs, and shuts even over those picked", () => {
    const shown = new ShownStorey();
    const foe = inTall(1, "foe");
    look(shown, [outside()], [foe]);
    shown.turnTo(0);
    expect(look(shown, [outside()], [foe]).open).toEqual([0, 0]);
    shown.turnTo(ROOFS);
    expect(look(shown, [outside()], [foe]).open).toEqual([1, null]);
    look(shown, [inTall(1)]);
    shown.turnTo(ROOFS);
    expect(look(shown, [inTall(1)])).toEqual({ level: 0, open: [null, null] });
    expect(shown.turned).toBe(ROOFS);
  });

  it("stays as turned until somebody is picked who isn't there, or whoever is picked goes up or down", () => {
    const turnedAfter = (turned: Turned, picked: FighterShown, next: readonly FighterShown[]) => {
      const shown = new ShownStorey();
      look(shown, [picked]);
      shown.turnTo(turned);
      look(shown, [picked]);
      look(shown, next);
      return shown.turned;
    };
    expect(turnedAfter(1, inTall(0), [inTall(0)])).toBe(1);
    expect(turnedAfter(1, inTall(0), [])).toBe(1);
    expect(turnedAfter(1, inTall(0), [inTall(0, "two")])).toBe(0);
    expect(turnedAfter(-1, inTall(0), [inTall(1)])).toBe(1);
    // Whoever is outside is on the ground, so its roofs stay off as the player goes from one to the next.
    expect(turnedAfter(0, outside(), [outside("two")])).toBe(0);
    expect(turnedAfter(1, outside(), [outside("two")])).toBe(ROOFS);
  });

  it("goes back to whoever is picked once more, though nothing about them has changed", () => {
    const shown = new ShownStorey();
    const picked = [inTall(1)];
    look(shown, picked);
    shown.turnTo(-1);
    expect(look(shown, picked).level).toBe(-1);
    shown.followAnew();
    expect(look(shown, picked)).toEqual({ level: 1, open: [1, null] });
  });

  it("goes to somebody who isn't picked, whatever it was turned to", () => {
    const shown = new ShownStorey();
    const [picked, foe] = [outside(), inTall(0, "foe")];
    look(shown, [picked], [inTall(1, "other"), foe]);
    shown.turnTo(-1);
    shown.goTo(foe);
    expect(look(shown, [picked], [inTall(1, "other"), foe])).toEqual({ level: 0, open: [0, null] });
    shown.goTo(outside("far"));
    expect(look(shown, [picked, outside("far")], [])).toEqual({ level: 0, open: [null, null] });
  });

  it("is the same view for as long as nothing changes, so that nothing is worked out again", () => {
    const shown = new ShownStorey();
    const first = shown.inView(board, [outside()]);
    expect(shown.inView(board, [outside("one", tall.at(7.5, 0))])).toBe(first);
    expect(shown.inView(board, [outside(), inLow("foe")])).not.toBe(first);
    shown.turnTo(1);
    expect(shown.inView(board, [])).not.toBe(first);
    expect(shown.inView(shownBoard({}), [])).not.toBe(shown.inView(board, []));
  });
});
