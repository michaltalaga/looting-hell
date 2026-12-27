import { beforeEach, describe, expect, it } from "vitest";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Sight } from "../../../../src/presentation/battle/boardSight";
import type { BoardStage } from "../../../../src/presentation/battle/boardStage";
import { EyeOnChosen } from "../../../../src/presentation/battle/eyeOnChosen";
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

const look = (chosen: readonly BattleFighter[], seconds = STEP) => {
  for (let passed = 0; passed < seconds; passed += STEP) eye.frame(STEP, stage as unknown as BoardStage, chosen, WIDTH, HEIGHT);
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
    expect(stage.sight).toEqual({ ...OPENING, aim: far.at });
  });

  it("looks between the two who have just met", () => {
    look([far, foe], 3);
    expect(stage.sight?.aim).toEqual({ x: 31, z: 28 });
  });

  it("goes there once: neither as they walk on, nor back as nobody is chosen", () => {
    look([far], 3);
    look([{ ...far, at: { x: 2, z: 2 } }], 3);
    look([], 3);
    expect(stage.sight?.aim).toEqual(far.at);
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
    expect(stage.sight).toEqual({ ...OPENING, aim: near.at });
    eye.goTo(foe);
    look([near], 3);
    expect(stage.sight?.aim).toEqual(foe.at);
  });

  it("leaves the view a battle opens with, though somebody out of it is chosen already", () => {
    eye = new EyeOnChosen();
    stage.sight = null;
    look([far]);
    stage.sight = OPENING;
    look([far], 3);
    expect(stage.sight).toBe(OPENING);
    look([foe], 3);
    expect(stage.sight?.aim).toEqual(foe.at);
  });
});
