import { beforeEach, describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { EyeOnChosen } from "../../../../src/presentation/battle/eyeOnChosen";
import type { CanvasBox } from "../../../../src/presentation/battle/pickBox";
import { fighterOf } from "../../support/battleFixtures";

const WIDTH = 800;
const HEIGHT = 600;
const STEP = 0.1;
const OPENING: Sight = { aim: { x: 10, z: 10 }, yaw: 0, pitch: 1, metresHigh: 12 };

/** A board looked at straight from above, twelve metres of it from top to bottom. */
class MapStage {
  sight: Sight | null = OPENING;

  lookFrom(sight: Sight): void {
    this.sight = sight;
  }

  screenSpots(fighters: readonly BattleFighter[]) {
    const { aim, metresHigh } = this.sight as Sight;
    const perMetre = HEIGHT / metresHigh;
    return fighters.map(({ id, at }) => ({ fighterId: id, x: WIDTH / 2 + (at.x - aim.x) * perMetre, y: HEIGHT / 2 - (at.z - aim.z) * perMetre }));
  }
}

const near = fighterOf("near", "south", { at: { x: 11, z: 9 } });
const far = fighterOf("far", "south", { at: { x: 30, z: 26 } });
const foe = fighterOf("foe", "north", { at: { x: 32, z: 30 } });

let stage: MapStage;
let eye: EyeOnChosen;

/** Nothing lies over the picture, unless a test says so. */
const WHOLE: CanvasBox = { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };

const look = (chosen: readonly BattleFighter[], seconds = STEP, clear = WHOLE) => {
  const picture = { width: WIDTH, height: HEIGHT, clear: () => clear };
  for (let passed = 0; passed < seconds; passed += STEP) eye.frame(STEP, stage as unknown as BoardStage, chosen, picture);
};

/** Looks at the middle of somebody, which lies over the ground a little behind their feet, from as near as before. */
const expectToLookAt = ({ at }: BattleFighter) => {
  const { aim, ...rest } = stage.sight as Sight;
  expect(aim.x).toBeCloseTo(at.x);
  expect(aim.z).toBeGreaterThanOrEqual(at.z);
  expect(aim.z).toBeLessThan(at.z + 1);
  expect({ ...rest, aim: OPENING.aim }).toEqual(OPENING);
};

beforeEach(() => {
  stage = new MapStage();
  eye = new EyeOnChosen();
  look([]);
});

describe("the eye on whoever is chosen", () => {
  it("glides to one out of view, as near and from the same side as before, and stays put for one in view", () => {
    look([near], 3);
    expect(stage.sight).toBe(OPENING);
    look([far]);
    expect(stage.sight?.aim.x).toBeGreaterThan(OPENING.aim.x);
    expect(stage.sight?.aim.x).toBeLessThan(far.at.x);
    look([far], 3);
    expectToLookAt(far);
  });

  it("looks between the two who have just met, as near as before where that shows both", () => {
    look([far, foe], 3);
    const { aim, metresHigh } = stage.sight as Sight;
    expect(aim.x).toBeCloseTo(31);
    expect(aim.z).toBeGreaterThan(far.at.z);
    expect(aim.z).toBeLessThan(foe.at.z);
    expect(metresHigh).toBe(OPENING.metresHigh);
  });

  it("looks from further off at two who stand far apart, from whichever side, so that both are in view", () => {
    for (const yaw of [0, 1, 2.5]) {
      stage.sight = { ...OPENING, yaw };
      eye = new EyeOnChosen();
      look([]);
      look([near, foe], 3);
      const { aim, metresHigh } = stage.sight as Sight;
      const distance = Math.hypot(foe.at.x - near.at.x, foe.at.z - near.at.z);
      const [toNear, toFoe] = [near, foe].map(({ at }) => Math.hypot(at.x - aim.x, at.z - aim.z)) as [number, number];
      expect(metresHigh).toBeGreaterThan(OPENING.metresHigh);
      expect(toNear + toFoe).toBeGreaterThanOrEqual(distance);
      expect(Math.max(toNear, toFoe)).toBeLessThan(distance);
    }
  });

  it("shows them beside the panels that lie over the board, and goes to one who is under a panel", () => {
    // Straight down, so that a pixel of the picture is as long both ways.
    stage.sight = { ...OPENING, pitch: Math.PI / 2 };
    const clear: CanvasBox = { left: 300, top: 60, right: 760, bottom: 500 };
    const spotsOf = (fighters: readonly BattleFighter[]) => stage.screenSpots(fighters);
    const hidden = fighterOf("hidden", "south", { at: { x: 5, z: 10 } });
    look([hidden], 3);
    expect(stage.sight.aim).toEqual(OPENING.aim);
    look([], STEP);
    look([hidden], 3, clear);
    for (const { x, y } of spotsOf([hidden])) {
      expect(x).toBeCloseTo((clear.left + clear.right) / 2);
      expect(Math.abs(y - (clear.top + clear.bottom) / 2)).toBeLessThan(HEIGHT / 10);
    }
    look([near, foe], 3, clear);
    for (const { x, y } of spotsOf([near, foe])) {
      expect(x).toBeGreaterThan(clear.left);
      expect(x).toBeLessThan(clear.right);
      expect(y).toBeGreaterThan(clear.top);
      expect(y).toBeLessThan(clear.bottom);
    }
  });

  it("goes there once: neither as they walk on, nor back as nobody is chosen", () => {
    look([far], 3);
    look([{ ...far, at: { x: 2, z: 2 } }], 3);
    look([], 3);
    expectToLookAt(far);
  });

  it("leaves the view to a player who moves it meanwhile", () => {
    look([far]);
    const moved = { ...OPENING, yaw: 1 };
    stage.lookFrom(moved);
    look([far], 3);
    expect(stage.sight).toBe(moved);
  });

  it("goes to whoever is asked for, though they are well in view, are chosen already or can't be", () => {
    look([near], 3);
    eye.goTo(near);
    look([near], 3);
    expectToLookAt(near);
    eye.goTo(foe);
    look([near], 3);
    expectToLookAt(foe);
  });

  it("looks at one on an upper floor where they are seen, up the picture from the ground under them", () => {
    const upstairs = { ...far, at: { ...far.at, y: 2.4 } };
    look([far], 3);
    const low = (stage.sight as Sight).aim;
    look([], STEP);
    look([near], 3);
    look([upstairs], 3);
    const high = (stage.sight as Sight).aim;
    expect(high.x).toBeCloseTo(low.x);
    expect(high.z - low.z).toBeCloseTo(2.4 / Math.tan(OPENING.pitch));
  });

  it("leaves the view a battle opens with, though somebody out of it is chosen already", () => {
    eye = new EyeOnChosen();
    stage.sight = null;
    look([far]);
    stage.sight = OPENING;
    look([far], 3);
    expect(stage.sight).toBe(OPENING);
    look([foe], 3);
    expectToLookAt(foe);
  });
});
