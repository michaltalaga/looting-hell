import { describe, expect, it } from "vitest";
import type { Level } from "../../../../src/domain/battle/storeys";
import { levelsOf, ShownStorey } from "../../../../src/presentation/battle/shownStorey";
import { boardOf, fighterOf } from "../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../support/houses";

const { board, at } = housed({}, TALL_HOUSE);
const on = (level: Level, id = "one") => fighterOf(id, "south", { at: at(0.5, 0, level) });

describe("the storey shown", () => {
  it("is one of those the board's houses have, the highest first", () => {
    expect(levelsOf(board)).toEqual([1, 0, -1]);
    expect(levelsOf(boardOf({}))).toEqual([0]);
  });

  it("is that of whoever is picked, and goes with them up and down", () => {
    const shown = new ShownStorey();
    for (const level of [0, 1, 0, -1] as const) {
      shown.follow([on(level)]);
      expect(shown.inView(board).level).toBe(level);
    }
  });

  it("stays where the player turned it until somebody else is picked or whoever is changes floor", () => {
    const shown = new ShownStorey();
    shown.follow([on(0)]);
    shown.turnTo(1);
    shown.follow([on(0)]);
    expect(shown.inView(board).level).toBe(1);
    shown.follow([on(0, "other")]);
    expect(shown.inView(board).level).toBe(0);
  });

  it("stays when nobody is picked, and while any of those picked is on it", () => {
    const shown = new ShownStorey();
    shown.follow([on(1)]);
    shown.follow([]);
    expect(shown.inView(board).level).toBe(1);
    shown.follow([on(0, "low"), on(1, "high")]);
    expect(shown.inView(board).level).toBe(1);
    shown.follow([on(0, "low"), on(-1, "deep")]);
    expect(shown.inView(board).level).toBe(0);
  });

  it("is the same view for as long as nothing changes, so that nothing is worked out again", () => {
    const shown = new ShownStorey();
    const first = shown.inView(board);
    expect(shown.inView(board)).toBe(first);
    shown.turnTo(1);
    expect(shown.inView(board)).not.toBe(first);
    expect(shown.inView(boardOf({}))).not.toBe(shown.inView(board));
  });
});
