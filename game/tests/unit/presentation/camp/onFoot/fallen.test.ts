import { describe, expect, it } from "vitest";
import { backSince, fallenBefore, fallenOf, fallenSince, isStillBrought, seenNow } from "../../../../../src/presentation/camp/onFoot/fallen";
import type { ToGrave } from "../../../../../src/presentation/camp/onFoot/home/burials";
import { isToGrave } from "../../../../../src/presentation/camp/onFoot/home/burials";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import { CEMETERY, graveOf, hasOwnGrave, markerOf } from "../../../../../src/presentation/camp/road/cemetery";
import type { Standing } from "../../../../../src/presentation/camp/road/ground";
import { NOTHING_SEEN } from "../../../../../src/presentation/camp/road/seenBand";
import { fighter, YET_TO_FIGHT } from "../campFixtures";

/** So many lie side by side. */
const ROW = 5;
const lying = (id: string, x: number): Placement => ({ id, doing: "lie", x, z: 1, turn: 90 });
const BAND = [fighter("a"), fighter("b", { recovering: true }), fighter("c", { recovering: true })];
const PLACES = { graveyard: CEMETERY, fighters: [lying("b", 1), lying("c", 2)] };

describe("who comes home from a battle", () => {
  const team = ["a", "b", "y"];
  const model = { band: BAND, dead: [fighter("y")], lastBattle: { id: "third", team, relic: null, haul: null } };
  const before = { ...NOTHING_SEEN, battles: new Set(["first", "second"]) };

  it("is everybody who went, where the band has fought since the player saw it last", () => {
    expect(backSince(NOTHING_SEEN, model)).toEqual(team);
    expect(backSince(before, model)).toEqual(team);
    expect(backSince(seenNow(model, before), { lastBattle: { id: "fourth", team: ["a"], relic: null, haul: null } })).toEqual(["a"]);
  });

  it("is nobody once that was seen, nor when the player has gone back to after an earlier battle, or to before the first", () => {
    const seen = seenNow(model, before);
    expect(backSince(seen, model)).toEqual([]);
    expect(backSince(seen, { lastBattle: { id: "second", team, relic: null, haul: null } })).toEqual([]);
    expect(backSince(seen, { lastBattle: YET_TO_FIGHT })).toEqual([]);
  });

  it("is everybody who went to a battle fought again, whoever fell in it the first time too", () => {
    const seen = seenNow(model, before);
    const again = { ...model, lastBattle: { id: "third, again", team, relic: null, haul: null } };
    expect(backSince(seen, again)).toEqual(team);
    expect(fallenSince(fallenBefore(team, again), again, PLACES).map(({ id }) => id)).toEqual(["b", "y"]);
  });
});

describe("who has fallen since the player saw the camp last", () => {
  it("is whoever was neither dead nor hurt then, the wounded first, each with where they are to be brought", () => {
    const before = { dead: new Set(["x"]), hurt: new Set(["b"]) };
    expect(fallenSince(before, { band: BAND, dead: [fighter("x"), fighter("y")] }, PLACES)).toEqual([
      { id: "c", bed: { x: 2, z: 1, turn: 90 } },
      { id: "y", grave: 1, marker: markerOf({ id: "y", led: false, advances: 0 }) },
    ]);
  });

  it("are only the dead where it befell them in the camp, as the wounded walk to their beds there", () => {
    const before = { dead: new Set(["x"]), hurt: new Set(["b"]) };
    expect(fallenSince(before, { band: BAND, dead: [fighter("x"), fighter("y")] }, PLACES, true).map(({ id }) => id)).toEqual(["y"]);
  });

  it("are buried from the right end of a row on, and a row further back before the next, but where the earth of one would be in the way of the next", () => {
    const placesOf = (before: number, count: number) => {
      const dead = Array.from({ length: before + count }, (_, index) => fighter(`d${index}`));
      const brought = fallenSince({ dead: new Set(dead.slice(0, before).map(({ id }) => id)), hurt: new Set() }, { band: [], dead }, { ...PLACES, fighters: [] }).filter(isToGrave).map(({ grave }) => grave);
      expect(brought.toSorted((one, other) => one - other)).toEqual(dead.slice(before).map((_, index) => before + index));
      return brought.map(graveOf);
    };
    const three = placesOf(0, 3).map(({ x }) => x);
    expect(three).toEqual(three.toSorted((one, other) => other - one));
    const [one, other] = placesOf(ROW - 1, 2) as [Standing, Standing];
    expect(other.z).toBeLessThan(one.z - 1);
    // Side by side they would each have to wait for the one to their right.
    const full = placesOf(0, ROW).map(({ x }) => x);
    expect(full).toEqual(full.toSorted((left, right) => left - right));
  });

  it("is nobody once that was seen", () => {
    const model = { band: BAND, dead: [fighter("x")] };
    expect(fallenSince(fallenOf(model), model, PLACES)).toEqual([]);
  });

  it("leaves out whoever shares a grave that others lie in", () => {
    const places = Array.from({ length: 200 }, (_, index) => index);
    const far = places.find((index) => !hasOwnGrave(index))!;
    const dead = places.slice(0, far + 1).map((index) => fighter(`d${index}`));
    const before = { dead: new Set(dead.slice(0, far).map(({ id }) => id)), hurt: new Set<string>() };
    expect(fallenSince(before, { band: [], dead }, { ...PLACES, fighters: [] })).toEqual([]);
  });

  it("are brought there only for as long as they belong there", () => {
    const toBed = { id: "c", bed: { x: 2, z: 1, turn: 90 } };
    expect(isStillBrought(toBed, { dead: [] }, PLACES)).toBe(true);
    expect(isStillBrought(toBed, { dead: [] }, { ...PLACES, fighters: [lying("c", 5)] })).toBe(false);
    const toGrave = (grave: number): ToGrave => ({ id: "y", grave, marker: "cross" });
    expect(isStillBrought(toGrave(0), { dead: [fighter("y")] }, PLACES)).toBe(true);
    expect(isStillBrought(toGrave(1), { dead: [fighter("y")] }, PLACES)).toBe(false);
  });
});
