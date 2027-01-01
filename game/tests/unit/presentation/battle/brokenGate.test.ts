import { describe, expect, it } from "vitest";
import type { BarrierShown } from "../../../../src/application/view/battle/battlePicture";
import type { PieceShown } from "../../../../src/application/view/battle/boardPicture";
import { BrokenGate, FALLING_SECONDS } from "../../../../src/presentation/battle/stage/scenery/brokenGate";
import { GROUND_IN_VIEW } from "../../../../src/presentation/battle/storeysInView";
import { spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { propOf } from "../../support/battleFixtures";
import { fieldOf } from "../../support/battleShown";

const HIGH = 6;
const DEEP = 0.5;
const LEAF = propOf("leaf", { width: 4, depth: DEEP, height: HIGH });
/** Its halves are one and the same thing, turned round. */
const PIECES: readonly PieceShown[] = [{ propId: "leaf", at: { x: 8, z: 16 }, turn: 180 }, { propId: "leaf", at: { x: 12, z: 16 }, turn: 0 }, { propId: "rock", at: { x: 3, z: 3 }, turn: 0 }];
const SHUT: BarrierShown = { propIds: ["leaf"], door: null, left: 1, struckFrom: null };
const BEFORE_IT = { x: 9, z: 14 };
const A_LOOK = 0.05;

const seen = (barrier: BarrierShown | null) => ({ field: fieldOf([], { barrier }), looksInside: false, storeys: GROUND_IN_VIEW });
const gate = () => new BrokenGate(PIECES, [LEAF, propOf("rock")], SHUT);
/** The top of each leaf, over the middle of its foot. */
const tops = (shown: BrokenGate) => shown.placesOf("leaf").map((place) => spotIn(new Vector3(0, HIGH, 0), place));
const corners = (shown: BrokenGate) => shown.placesOf("leaf").flatMap((place) => [-1, 1].flatMap((front) => [0, HIGH].map((high) => spotIn(new Vector3(0, high, (front * DEEP) / 2), place))));

function strikeDown(from = BEFORE_IT) {
  const shown = gate();
  shown.follow(seen({ ...SHUT, left: 0.2, struckFrom: from }), A_LOOK);
  const down = seen({ ...SHUT, left: 0, struckFrom: from });
  return { shown, down };
}

describe("a gate to be broken down, as it is seen", () => {
  it("stands upright where the board has it, and takes up nothing else of the board", () => {
    const shown = gate();
    shown.follow(seen(SHUT), A_LOOK);
    expect(shown.propIds).toEqual(["leaf"]);
    expect(shown.placesOf("rock")).toEqual([]);
    expect(tops(shown).map(({ x, y, z }) => [x, y, z].map((number) => Math.round(number * 100) / 100))).toEqual([[8, HIGH, 16], [12, HIGH, 16]]);
  });

  it("trembles at a blow, away from whoever struck it, and stands still again after that", () => {
    const shown = gate();
    shown.follow(seen(SHUT), A_LOOK);
    const struck = seen({ ...SHUT, left: 0.8, struckFrom: BEFORE_IT });
    expect(shown.follow(struck, A_LOOK)).toBe(true);
    const leaning: number[] = [];
    for (let looks = 0; looks < 20 && shown.follow(struck, A_LOOK); looks += 1) leaning.push(...tops(shown).map(({ z }) => z - 16));
    expect(Math.max(...leaning)).toBeGreaterThan(0.02);
    expect(Math.min(...leaning)).toBeGreaterThan(-0.01);
    expect(shown.follow(struck, A_LOOK)).toBe(false);
    for (const { z } of tops(shown)) expect(z).toBeCloseTo(16);
  });

  it.each([{ from: BEFORE_IT, to: 1 }, { from: { x: 9, z: 18 }, to: -1 }])("falls over away from whoever broke it, both leaves the same way, and lies flat on the ground and not in it ($to)", ({ from, to }) => {
    const { shown, down } = strikeDown(from);
    let high = HIGH;
    for (let passed = 0; passed < FALLING_SECONDS + A_LOOK; passed += A_LOOK) {
      shown.follow(down, A_LOOK);
      const [one, other] = tops(shown);
      expect(one!.y).toBeCloseTo(other!.y);
      expect(one!.y).toBeLessThanOrEqual(high + 0.1);
      high = one!.y;
    }
    for (const { z } of tops(shown)) expect((z - 16) * to).toBeGreaterThan(HIGH - DEEP);
    for (const { y } of corners(shown)) expect(y).toBeGreaterThan(-0.001);
    expect(Math.max(...corners(shown).map(({ y }) => y))).toBeCloseTo(DEEP);
    expect(shown.follow(down, A_LOOK)).toBe(false);
  });

  it("lies there already where it is first seen broken, and stands again in a battle gone back to", () => {
    const shown = gate();
    shown.follow(seen({ ...SHUT, left: 0, struckFrom: BEFORE_IT }), A_LOOK);
    for (const { y } of tops(shown)) expect(y).toBeLessThan(DEEP);
    expect(shown.follow(seen(SHUT), A_LOOK)).toBe(true);
    for (const { y } of tops(shown)) expect(y).toBeCloseTo(HIGH);
  });

  describe("with a small door in one of its leaves", () => {
    const DOOR = propOf("door", { width: 1.2, depth: 0.3, height: 2 });
    const WITH_DOOR: BarrierShown = { ...SHUT, door: { propId: "door", isOpen: false } };
    const OPEN: BarrierShown = { ...WITH_DOOR, door: { propId: "door", isOpen: true } };
    const gateWithDoor = () => new BrokenGate([...PIECES, { propId: "door", at: { x: 8, z: 16 }, turn: 180 }], [LEAF, DOOR, propOf("rock")], WITH_DOOR);
    const middleOf = (shown: BrokenGate) => shown.placesOf("door").map((place) => spotIn(new Vector3(0, 0, 0), place))[0]!;
    const lookOn = (shown: BrokenGate, barrier: BarrierShown) => {
      let looks = 0;
      while (looks < 100 && shown.follow(seen(barrier), A_LOOK)) looks += 1;
      expect(looks).toBeLessThan(100);
      return looks;
    };

    it("has it open outwards, to where its front is, the leaf standing still, and shut again", () => {
      const shown = gateWithDoor();
      shown.follow(seen(WITH_DOOR), A_LOOK);
      expect(shown.propIds).toEqual(["leaf", "door"]);
      const [shut, leaves] = [middleOf(shown), tops(shown)];
      expect(shut.x).toBeCloseTo(8);
      expect(shut.z).toBeCloseTo(16);
      shown.follow(seen(OPEN), A_LOOK);
      shown.follow(seen(OPEN), A_LOOK);
      expect(middleOf(shown).z).toBeLessThan(16 - DEEP / 2);
      expect(lookOn(shown, OPEN)).toBeGreaterThan(0);
      // Out of the way of whoever comes out.
      expect(Math.abs(middleOf(shown).x - 8)).toBeGreaterThan(1);
      expect(tops(shown)).toEqual(leaves);
      lookOn(shown, WITH_DOOR);
      expect(middleOf(shown).x).toBeCloseTo(shut.x);
      expect(middleOf(shown).z).toBeCloseTo(shut.z);
    });

    it("has it fall with the leaf that it is in", () => {
      const shown = gateWithDoor();
      shown.follow(seen(WITH_DOOR), A_LOOK);
      lookOn(shown, { ...WITH_DOOR, left: 0, struckFrom: BEFORE_IT });
      const [top] = shown.placesOf("door").map((place) => spotIn(new Vector3(0, 2, 0), place));
      expect(top!.y).toBeLessThan(DEEP);
      expect(top!.z).toBeGreaterThan(17);
    });
  });

  it("is pointed at anywhere on its leaves while it stands", () => {
    const shown = gate();
    // Seen from straight before it, a metre being ten pixels.
    const onPage = ({ x, y }: Vector3) => ({ x: x * 10, y: 100 - y * 10 });
    expect(shown.isAt({ x: 90, y: 70 }, onPage)).toBe(false);
    shown.follow(seen(SHUT), A_LOOK);
    expect(shown.isAt({ x: 90, y: 70 }, onPage)).toBe(true);
    expect(shown.isAt({ x: 130, y: 45 }, onPage)).toBe(true);
    expect(shown.isAt({ x: 90, y: 20 }, onPage)).toBe(false);
    expect(shown.isAt({ x: 30, y: 70 }, onPage)).toBe(false);
    shown.follow(seen({ ...SHUT, left: 0, struckFrom: BEFORE_IT }), A_LOOK);
    expect(shown.isAt({ x: 90, y: 70 }, onPage)).toBe(false);
  });
});
