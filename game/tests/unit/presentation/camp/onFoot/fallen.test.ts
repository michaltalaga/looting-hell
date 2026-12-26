import { describe, expect, it } from "vitest";
import { backSince, fallenOf, fallenSince, isStillBrought, seenNow } from "../../../../../src/presentation/camp/onFoot/fallen";
import type { Placement } from "../../../../../src/presentation/camp/road/arrangeBand";
import { graveOf, hasOwnGrave, markerOf } from "../../../../../src/presentation/camp/road/cemetery";
import { fighter } from "../campFixtures";

const lying = (id: string, x: number): Placement => ({ id, doing: "lie", x, z: 1, turn: 90 });
const BAND = [fighter("a"), fighter("b", { recovering: true }), fighter("c", { recovering: true })];
const PLACES = { fighters: [lying("b", 1), lying("c", 2)] };

describe("who comes home from a battle", () => {
  const team = ["a", "b", "y"];
  const model = { band: BAND, dead: [fighter("y")], lastBattle: { number: 3, team } };

  it("is everybody who went, where the band has fought since the player saw it last", () => {
    expect(backSince({ battles: 2 }, model)).toEqual(team);
  });

  it("is nobody once that was seen, nor when the player has gone back to before a battle", () => {
    expect(backSince(seenNow(model), model)).toEqual([]);
    expect(backSince(seenNow(model), { lastBattle: { number: 2, team } })).toEqual([]);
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

  it("are buried from the right end of a row on, and a row further back before the next", () => {
    const dead = Array.from({ length: 8 }, (_, index) => fighter(`d${index}`));
    const brought = fallenSince({ dead: new Set(["d0"]), hurt: new Set() }, { band: [], dead }, { fighters: [] });
    const places = brought.map((each) => ("grave" in each ? graveOf(each.grave) : null)!);
    expect(places).toHaveLength(7);
    for (const [index, next] of places.slice(1).entries()) {
      const isInNextRow = next.z < places[index]!.z - 1;
      expect(isInNextRow || (Math.abs(next.z - places[index]!.z) < 0.5 && next.x < places[index]!.x)).toBe(true);
    }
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
    expect(fallenSince(before, { band: [], dead }, { fighters: [] })).toEqual([]);
  });

  it("are brought there only for as long as they belong there", () => {
    const toBed = { id: "c", bed: { x: 2, z: 1, turn: 90 } };
    expect(isStillBrought(toBed, { dead: [] }, PLACES)).toBe(true);
    expect(isStillBrought(toBed, { dead: [] }, { fighters: [lying("c", 5)] })).toBe(false);
    expect(isStillBrought({ id: "y", grave: 0, marker: "cross" }, { dead: [fighter("y")] }, PLACES)).toBe(true);
    expect(isStillBrought({ id: "y", grave: 1, marker: "cross" }, { dead: [fighter("y")] }, PLACES)).toBe(false);
  });
});
