import { describe, expect, it } from "vitest";
import type { SeenSpot } from "../../../../src/presentation/battle/pickOnBoard";
import { onBoard, pickOnBoard } from "../../../../src/presentation/battle/pickOnBoard";
import { boardOf, fighterOf } from "../../support/battleFixtures";

const NEAR = fighterOf("near", "south");
const FAR = fighterOf("far", "north");
const FALLEN = fighterOf("fallen", "north", { woundsLeft: 0, activity: "down" });
const CHESTS: Readonly<Record<string, SeenSpot>> = { near: { x: 100, y: 200, perMetre: 60 }, far: { x: 120, y: 200, perMetre: 10 }, fallen: { x: 300, y: 200, perMetre: 60 } };
const GROUND = { x: 3, z: 4 };
const DOOR = { doorId: "door-1" };

const clicked = (x: number, y = 200, { house = null as typeof DOOR | null, ground = GROUND as typeof GROUND | null } = {}) => pickOnBoard({ x, y }, [NEAR, FAR, FALLEN], { chestOf: ({ id }) => CHESTS[id] ?? null, house: () => house, ground: () => ground });

describe("a click on the picture of a board", () => {
  it("picks whoever's chest is nearest to it, within reach of how large they are there", () => {
    expect(clicked(105)).toEqual({ fighterId: "near" });
    expect(clicked(118)).toEqual({ fighterId: "far" });
    // Twelve pixels beside somebody seen from afar is more than a metre: the ground next to them is meant.
    expect(clicked(135)).toEqual({ ground: GROUND });
  });

  it("means what is there where there is nobody standing: a door first, then the ground, or nothing", () => {
    expect(clicked(300)).toEqual({ ground: GROUND });
    expect(clicked(300, 200, { house: DOOR })).toEqual(DOOR);
    expect(clicked(100, 200, { house: DOOR })).toEqual({ fighterId: "near" });
    expect(clicked(300, 200, { ground: null })).toBeNull();
  });

  it("picks nobody who isn't in the picture", () => {
    expect(pickOnBoard({ x: 0, y: 0 }, [NEAR], { chestOf: () => null, house: () => null, ground: () => null })).toBeNull();
  });

  it("knows which ground is the board's", () => {
    const board = boardOf({ width: 20, depth: 10 });
    expect(onBoard({ x: 20, z: 10 }, board)).toEqual({ x: 20, z: 10 });
    for (const off of [{ x: 20.1, z: 5 }, { x: 5, z: 10.1 }, { x: -0.1, z: 5 }, { x: 5, z: -0.1 }, null]) expect(onBoard(off, board)).toBeNull();
    expect(onBoard({ x: 1, z: 1 }, null)).toBeNull();
  });
});
