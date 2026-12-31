import { beforeEach, describe, expect, it } from "vitest";
import type { FighterShown } from "../../../../src/application/view/battle/battlePicture";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { EyeOnChosen } from "../../../../src/presentation/battle/eyeOnChosen";
import type { Box } from "../../../../src/presentation/space/spot";
import { shownFighter } from "../../support/battleShown";
import { MAP_HEIGHT as HEIGHT, MapStage, MAP_WIDTH as WIDTH } from "../../support/mapStage";

const STEP = 0.1;
const OPENING: Sight = { aim: { x: 10, z: 10 }, yaw: 0, pitch: 1, metresHigh: 12 };

const near = shownFighter("near", "south", { at: { x: 11, z: 9 } });
const far = shownFighter("far", "south", { at: { x: 30, z: 26 } });
const foe = shownFighter("foe", "north", { at: { x: 32, z: 30 } });

let stage: MapStage;
let eye: EyeOnChosen;

/** Nothing lies over the picture, unless a test says so. */
const WHOLE: Box = { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };

const look = (chosen: readonly FighterShown[], seconds = STEP, clear = WHOLE, over: readonly Box[] = []) => {
  const picture = { width: WIDTH, height: HEIGHT, over: () => over, clear: () => clear };
  for (let passed = 0; passed < seconds; passed += STEP) eye.frame(STEP, stage as unknown as BoardStage, chosen, picture);
};

/** Looks at the middle of somebody, which lies over the ground a little behind their feet, from as near as before. */
const expectToLookAt = ({ at }: FighterShown) => {
  const { aim, ...rest } = stage.sight as Sight;
  expect(aim.x).toBeCloseTo(at.x);
  expect(aim.z).toBeGreaterThanOrEqual(at.z);
  expect(aim.z).toBeLessThan(at.z + 1);
  expect({ ...rest, aim: OPENING.aim }).toEqual(OPENING);
};

beforeEach(() => {
  stage = new MapStage(OPENING);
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
    const clear: Box = { left: 300, top: 60, right: 760, bottom: 500 };
    const spotsOf = (fighters: readonly FighterShown[]) => stage.screenSpots(fighters);
    const hidden = shownFighter("hidden", "south", { at: { x: 5, z: 10 } });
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

  describe("after a blow of whoever is chosen", () => {
    const BLOW = { targetId: foe.id, swungAt: 0, letsGoAt: 1, landsAt: 1, endsAt: 1.7, missile: "ball" } as const;
    const shooting = { ...far, blow: BLOW };
    /** The player has gone to look at the one shot at, far from the shooter. */
    const atTarget: Sight = { ...OPENING, aim: { x: 60, z: 60 } };

    beforeEach(() => {
      look([far], 3);
      stage.lookFrom(atTarget);
      look([shooting], 1.7);
    });

    it("comes back to them, once what came of it has been seen", () => {
      look([far], STEP);
      expect(stage.sight).toBe(atTarget);
      look([far], 3);
      expectToLookAt(far);
    });

    it("stays where it is once they have nothing left to do, or the player looks elsewhere meanwhile", () => {
      look([], 3);
      expect(stage.sight).toBe(atTarget);
      look([shooting], 1.7);
      look([far], STEP);
      const elsewhere = { ...atTarget, yaw: 1 };
      stage.lookFrom(elsewhere);
      look([far], 3);
      expect(stage.sight).toBe(elsewhere);
    });

    it("stays with whoever the player asks for meanwhile", () => {
      look([far], STEP);
      eye.goTo(foe);
      look([far], 3);
      expectToLookAt(foe);
    });
  });

  it("goes to one right under the picture's upper edge, as there is no room over their head for what is said and asked there", () => {
    look([{ ...near, at: { x: 10, z: 14.5 } }], 3);
    expect((stage.sight as Sight).aim.z).toBeGreaterThan(13);
  });

  describe("in a low window, with portraits in an upper corner", () => {
    const PORTRAITS: Box = { left: 500, top: 0, right: WIDTH, bottom: 180 };
    const LOW: Box = { ...WHOLE, top: 180, bottom: 430 };
    const lookLow = (chosen: readonly FighterShown[]) => look(chosen, 3, LOW, [PORTRAITS]);
    const isMovedBy = (fighter: FighterShown) => {
      const before = stage.sight;
      lookLow([fighter]);
      return stage.sight !== before;
    };

    it("stays where it is as one after another of those who stand close together is chosen", () => {
      lookLow([far]);
      const { x, z } = far.at;
      const behind = shownFighter("behind", "south", { at: { x: x - 1, z: z + 1.5 } });
      const before = shownFighter("before", "south", { at: { x: x + 1, z: z - 1.5 } });
      for (const next of [behind, before, far, behind]) expect(isMovedBy(next), next.id).toBe(false);
    });

    it("goes to one whose name and buttons the portraits would hide", () => {
      lookLow([far]);
      expect(isMovedBy(shownFighter("under", "south", { at: { x: far.at.x + 4, z: far.at.z + 1.5 } }))).toBe(true);
    });

    it("finds whoever it has just brought to the middle well in view, however little room there is, and one a little behind them too", () => {
      const lower: Box = { ...LOW, bottom: 300 };
      const across: Box = { ...WHOLE, bottom: LOW.top };
      look([far], 3, lower, [across]);
      const there = stage.sight;
      for (const next of [shownFighter("behind", "south", { at: { x: far.at.x - 1, z: far.at.z + 0.2 } }), far]) look([next], 3, lower, [across]);
      expect(stage.sight).toBe(there);
    });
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
