import { describe, expect, it } from "vitest";
import type { ThingShown } from "../../../../src/application/view/battle/battlePicture";
import { LyingThings } from "../../../../src/presentation/battle/stage/scenery/lyingThings";
import { GROUND_IN_VIEW, StoreysInView } from "../../../../src/presentation/battle/storeysInView";
import { spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { isGone } from "../../support/alike";
import { propOf } from "../../support/battleFixtures";
import { fieldOf } from "../../support/battleShown";
import { housed, TALL_HOUSE } from "../../support/houses";

const BOX: ThingShown = { propId: "box", at: { x: 3, z: 5 } };
const seen = (things: readonly ThingShown[] = [BOX], storeys = GROUND_IN_VIEW) => ({ field: fieldOf([], { things }), looksInside: false, storeys });
const whereabouts = (thing: LyingThings) => thing.placesOf("box").map((place) => (isGone(place) ? null : spotIn(Vector3.Zero(), place).asArray()));

describe("what lies on the board to be taken up", () => {
  it("lies in its place until somebody has it, and where it is dropped after that", () => {
    const thing = new LyingThings(["box"], []);
    expect(thing.follow(seen())).toBe(true);
    expect(whereabouts(thing)).toEqual([[3, 0, 5]]);
    expect(thing.follow(seen([]))).toBe(true);
    expect(whereabouts(thing)).toEqual([null]);
    expect(thing.follow(seen([{ ...BOX, at: { x: 7, z: 2 } }]))).toBe(true);
    expect(whereabouts(thing)).toEqual([[7, 0, 2]]);
  });

  it("rests on what it is said to, as high as that is and turned as it is", () => {
    const bed = { ...propOf("bed", { width: 2, depth: 3, height: 1 }), rest: { right: 0, front: -1, height: 0.8 } };
    const resting = (turn: number) => {
      const thing = new LyingThings(["box"], [bed]);
      thing.follow(seen([{ ...BOX, on: { propId: "bed", at: { x: 8, z: 8 }, turn } }]));
      return whereabouts(thing)[0]!.map((number) => Math.round(number * 100) / 100 + 0);
    };
    // Its front is where it is turned to, so its head is the other way.
    expect(resting(0)).toEqual([8, 0.8, 7]);
    expect(resting(180)).toEqual([8, 0.8, 9]);
    expect(resting(90)).toEqual([7, 0.8, 8]);
  });

  it("is seen in a house on the floor it lies on alone, in a cellar too", () => {
    const { board, at } = housed({}, TALL_HOUSE);
    for (const lies of [-1, 0, 1]) {
      const thing = new LyingThings(["box"], []);
      for (const level of [-1, 0, 1]) {
        thing.follow(seen([{ ...BOX, at: at(0.5, 0, lies) }], new StoreysInView(board, level)));
        expect(whereabouts(thing)[0] !== null).toBe(level === lies);
      }
    }
  });

  it("is drawn once for each thing there may be of a kind, those too that are seen nowhere yet", () => {
    const things = new LyingThings(["cup", "box", "cup", "cup"], []);
    things.follow(seen([{ propId: "cup", at: { x: 1, z: 1 } }]));
    expect(things.propIds).toEqual(["cup", "box"]);
    expect([things.placesOf("cup").length, things.placesOf("box").length]).toEqual([3, 1]);
    expect(things.placesOf("cup").map(({ m }) => m[12])).toEqual([1, 0, 0]);
  });

  it("is moved only as something of that changes, and is no other prop", () => {
    const thing = new LyingThings(["box"], []);
    thing.follow(seen());
    expect(thing.follow(seen())).toBe(false);
    expect(thing.placesOf("barrel")).toEqual([]);
  });
});
