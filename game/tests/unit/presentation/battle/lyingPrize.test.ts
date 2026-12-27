import { Matrix, Vector3 } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import type { Prize } from "../../../../src/domain/battle/prize";
import { LyingPrize } from "../../../../src/presentation/battle/babylon/lyingPrize";
import { GROUND_IN_VIEW, StoreysInView } from "../../../../src/presentation/battle/storeysInView";
import { battleOf } from "../../support/battleFixtures";
import { housed, TALL_HOUSE } from "../../support/houses";

const PRIZE: Prize = { propId: "box", name: "the box", sideId: "south", at: { x: 3, z: 5 }, carrierId: null, wayOut: [] };
const seen = (more: Partial<Prize>, storeys = GROUND_IN_VIEW) => ({ state: battleOf([], { prize: { ...PRIZE, ...more } }), looksInside: false, storeys });
const whereabouts = (thing: LyingPrize) => thing.placesOf("box").map((place) => (place.equals(Matrix.Scaling(0, 0, 0)) ? null : Vector3.TransformCoordinates(Vector3.Zero(), place).asArray()));

describe("what one side has come for, on the board", () => {
  it("lies in its place until somebody has it, and where it is dropped after that", () => {
    const thing = new LyingPrize("box");
    expect(thing.follow(seen({}))).toBe(true);
    expect(whereabouts(thing)).toEqual([[3, 0, 5]]);
    expect(thing.follow(seen({ carrierId: "a" }))).toBe(true);
    expect(whereabouts(thing)).toEqual([null]);
    expect(thing.follow(seen({ at: { x: 7, z: 2 } }))).toBe(true);
    expect(whereabouts(thing)).toEqual([[7, 0, 2]]);
  });

  it("is seen in a house on the floor it lies on alone, in a cellar too", () => {
    const { board, at } = housed({}, TALL_HOUSE);
    for (const lies of [-1, 0, 1]) {
      const thing = new LyingPrize("box");
      for (const level of [-1, 0, 1]) {
        thing.follow(seen({ at: at(0.5, 0, lies) }, new StoreysInView(board, level)));
        expect(whereabouts(thing)[0] !== null).toBe(level === lies);
      }
    }
  });

  it("is moved only as something of that changes, and is no other prop", () => {
    const thing = new LyingPrize("box");
    thing.follow(seen({}));
    expect(thing.follow(seen({}))).toBe(false);
    expect(thing.placesOf("barrel")).toEqual([]);
  });
});
