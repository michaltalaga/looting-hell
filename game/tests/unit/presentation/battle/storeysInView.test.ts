import { describe, expect, it } from "vitest";
import type { Point } from "../../../../src/domain/battle/point";
import { heightOf } from "../../../../src/domain/battle/point";
import type { Level } from "../../../../src/domain/battle/storeys";
import { STOREY } from "../../../../src/domain/battle/storeys";
import type { Look } from "../../../../src/presentation/battle/storeysInView";
import { GROUND_IN_VIEW, housesIn, spotAsHigh, StoreysInView } from "../../../../src/presentation/battle/storeysInView";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { shownFighter } from "../../support/battleShown";
import { housed, TALL_HOUSE } from "../../support/houses";

const CELLAR: Level = -1;
const UPPER: Level = 1;
const LEVELS = [UPPER, 0, CELLAR] as const;

const { board, at } = housed({}, TALL_HOUSE);
const space = new HexSpace(board);
const viewOf = (level: Level) => new StoreysInView(board, level);
/** Inside, away from any stairs, on each storey; and outside. */
const [UPSTAIRS, INSIDE, BELOW, OUTSIDE] = [at(0.5, 0, UPPER), at(0.5, 0), at(0.5, 0, CELLAR), at(6.5, 0)];
/** A hex of the stairs up, and one of those out of the cellar. */
const [ON_STAIRS, ON_CELLAR_STAIRS] = [space.cellAt(at(0.5, 2)) as Point, space.cellAt(at(-0.5, -2, CELLAR)) as Point];

/** Which of the storeys show something here. */
const shownFrom = (spot: Point) => LEVELS.filter((level) => viewOf(level).shows(spot));

describe("what is in view of a house with one storey shown", () => {
  it("is that storey alone, and the ground outside but for the cellar", () => {
    expect(shownFrom(UPSTAIRS)).toEqual([UPPER]);
    expect(shownFrom(INSIDE)).toEqual([0]);
    expect(shownFrom(BELOW)).toEqual([CELLAR]);
    expect(shownFrom(OUTSIDE)).toEqual([UPPER, 0]);
    expect(LEVELS.filter((level) => viewOf(level).isUnderground)).toEqual([CELLAR]);
  });

  it("holds whoever is on stairs, seen from the floors at both their ends", () => {
    expect(shownFrom(ON_STAIRS)).toEqual([UPPER, 0]);
    expect(shownFrom(ON_CELLAR_STAIRS)).toEqual([0, CELLAR]);
  });

  it("tells how many floors up or down whoever is in the house is, but of nobody outside or on the one shown", () => {
    const floorsUp = (level: Level) => [UPSTAIRS, INSIDE, BELOW, OUTSIDE].map(viewOf(level).floorsUp.bind(viewOf(level)));
    expect(floorsUp(UPPER)).toEqual([0, -1, -2, 0]);
    expect(floorsUp(0)).toEqual([1, 0, -1, 0]);
    // Outside is hidden from the cellar, but it is no floor of the house.
    expect(floorsUp(CELLAR)).toEqual([2, 1, 0, 0]);
  });

  it("is another storey in each house, and the ground alone in one that is whole", () => {
    const far = housed({ width: 60 }, TALL_HOUSE);
    const both = { floors: [...board.floors, ...far.board.floors], stairs: [...board.stairs, ...far.board.stairs] };
    const [near] = housesIn(both);
    const view = new StoreysInView(both, 0, new Map([[near!, UPPER]]));
    expect(housesIn(both).map(({ floors }) => view.openTo(floors[0]!))).toEqual([UPPER, null]);
    expect(view.among([UPSTAIRS, INSIDE, OUTSIDE])).toEqual([UPSTAIRS, OUTSIDE]);
    expect(view.among([far.at(0.5, 0, UPPER), far.at(0.5, 0), far.at(6.5, 0)])).toEqual([far.at(0.5, 0), far.at(6.5, 0)]);
    expect([INSIDE, far.at(0.5, 0, UPPER)].map((spot) => view.floorsUp(spot))).toEqual([-1, 1]);
    const straightDown = (spot: Point): Look => ({ from: { x: spot.x, y: 9, z: spot.z }, step: { x: 0, y: -1, z: 0 } });
    expect([UPSTAIRS, far.at(0.5, 0)].map((spot) => heightOf(view.met(straightDown(spot))!))).toEqual([STOREY, 0]);
  });

  it("leaves out those of a list who aren't, and hands on the list itself where there are no storeys", () => {
    const fighters = [shownFighter("up", "south", { at: UPSTAIRS }), shownFighter("in", "south", { at: INSIDE })];
    expect(viewOf(UPPER).amongFighters(fighters).map(({ id }) => id)).toEqual(["up"]);
    expect(viewOf(0).among([UPSTAIRS, INSIDE, OUTSIDE])).toEqual([INSIDE, OUTSIDE]);
    expect(GROUND_IN_VIEW.amongFighters(fighters)).toBe(fighters);
  });

  it("slopes on stairs alone, and is no wider there than they are", () => {
    const view = viewOf(0);
    const { x, z } = view.riseAt(ON_STAIRS);
    // They go up to the west, as far up as two hexes are long.
    expect([x, z]).toEqual([expect.closeTo(-STOREY / board.stairs[0]!.depth), expect.closeTo(0)]);
    expect(view.sidesAt(ON_STAIRS)).toBeCloseTo(board.stairs[0]!.width / 2);
    expect(view.riseAt(INSIDE)).toEqual({ x: 0, z: 0 });
    expect(view.sidesAt(INSIDE)).toBe(Infinity);
  });
});

describe("the spot that the player points at", () => {
  /** Looks down from high up in the south, or from nearly right over it, through a spot of any height. */
  const through = (spot: Point, slant = 0.6): Look => ({ from: { x: spot.x, y: heightOf(spot) + 9, z: spot.z - slant * 9 }, step: { x: 0, y: -1, z: slant } });
  const expectMet = (level: Level, look: Look, spot: Point | null) => {
    const met = viewOf(level).met(look);
    if (!spot) return expect(met).toBeNull();
    expect({ ...met, y: heightOf(met!) }).toEqual({ x: expect.closeTo(spot.x), y: expect.closeTo(heightOf(spot)), z: expect.closeTo(spot.z) });
  };

  it("is on the floor shown, whatever lies under it", () => {
    expectMet(UPPER, through(UPSTAIRS), UPSTAIRS);
    expectMet(0, through(INSIDE), INSIDE);
    expectMet(CELLAR, through(BELOW), BELOW);
  });

  it("is on the ground beside the house, but not while the cellar is shown", () => {
    expectMet(UPPER, through(OUTSIDE), OUTSIDE);
    expectMet(CELLAR, through(OUTSIDE), null);
  });

  it("is on the stairs, from the floor they leave and from the one they come out on", () => {
    expectMet(0, through(ON_STAIRS), ON_STAIRS);
    expectMet(UPPER, through(ON_STAIRS, 0.1), ON_STAIRS);
    // At a slant the edge of the floor they come up through is before them.
    expect(heightOf(viewOf(UPPER).met(through(ON_STAIRS))!)).toBe(STOREY);
    expectMet(0, through(ON_CELLAR_STAIRS), ON_CELLAR_STAIRS);
  });

  it("is none where the look goes level or up", () => {
    expectMet(0, { from: { ...OUTSIDE, y: 2 }, step: { x: 0, y: 0, z: 1 } }, null);
    expect(spotAsHigh({ from: { x: 0, y: 2, z: 0 }, step: { x: 0, y: 0.1, z: 1 } }, 1)).toBeNull();
    expect(spotAsHigh({ from: { x: 0, y: 2, z: 0 }, step: { x: 0, y: -0.5, z: 1 } }, 1)).toEqual({ x: 0, z: 2 });
  });
});
