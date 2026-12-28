import { afterAll, describe, expect, it } from "vitest";
import { floorsOf, obstaclesOf } from "../../../src/domain/battle/board";
import { covers, spotOf } from "../../../src/domain/battle/footprint";
import type { Point } from "../../../src/domain/battle/point";
import type { PropDefinition } from "../../../src/domain/model/battlefield";
import { FreeSpace } from "../../../src/rules/battle/free/freeSpace";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";
import { FREE_ONLY, TRIAL_TERRAINS } from "../../../src/themes/trialBattle/trialTerrains";
import { sceneOfModels } from "../support/sceneOfModels";
import { CELL, stoodBy } from "../support/stoodGround";

/** How far from their middle a fighter's legs go, in metres. */
const LEGS = 0.15;
/** How far to either side of a doorway's middle there must be nothing, in metres. */
const STEP_THROUGH = 0.8;
/** The middle of the board that a house is looked at on. */
const MIDDLE: Point = { x: 9, z: 9 };

const { library } = sceneOfModels(afterAll);

const houses = BATTLEFIELD.props.filter(({ house }) => house?.outline);

function groundOf(prop: PropDefinition) {
  const standing = { at: MIDDLE, turn: 0 };
  const obstacles = obstaclesOf(prop, MIDDLE, 0, 0);
  const floors = floorsOf(prop.house!, standing);
  const ground = { width: MIDDLE.x * 2, depth: MIDDLE.z * 2, obstacles, floors, stairs: [] };
  const doors = obstacles.flatMap(({ wall, footprint }) => (wall?.kind === "door" ? [{ id: wall.id, footprint }] : []));
  return { space: new FreeSpace(ground).withOpen(doors.map(({ id }) => id)), floor: floors[0]!, doors };
}

describe.each(houses.map((prop) => [prop.id, prop] as const))("a house that fits no hexes: %s", (_, prop) => {
  const { space, floor, doors } = groundOf(prop);
  const isIndoors = (at: Point) => covers(floor, at);
  /** A spot of the board as the model has it. */
  const inModel = ({ x, z }: Point): Point => ({ x: x - MIDDLE.x, z: z - MIDDLE.z });

  it("has nothing of its model standing where fighters may", async () => {
    const stood = await stoodBy(library, prop);
    const legs = evenly(LEGS).flatMap((x) => evenly(LEGS).map((z) => ({ x, z }))).filter(({ x, z }) => Math.hypot(x, z) <= LEGS);
    expect(space.cells.filter((at) => legs.some(({ x, z }) => stood.has(inModel({ x: at.x + x, z: at.z + z }))))).toEqual([]);
  });

  it("has nothing in its doorways, nor right before or behind them", async () => {
    const stood = await stoodBy(library, prop);
    expect(doors.length).toBeGreaterThan(0);
    for (const { footprint } of doors) {
      // The door's posts stand at its very edges, and lean a little.
      const blocked = evenly(footprint.width / 2 - 2 * CELL).flatMap((across) => evenly(STEP_THROUGH).filter((through) => stood.has(inModel(spotOf(footprint, across, through)))));
      expect(blocked).toEqual([]);
    }
  });

  it("lets fighters come through its doors to every place there is inside it", () => {
    const inside = space.cells.filter(isIndoors);
    const reached = space.joinedTo([space.cells.find((at) => !isIndoors(at))!], () => true).filter(isIndoors);
    expect(inside.length).toBeGreaterThan(0);
    expect(reached).toHaveLength(inside.length);
  });
});

it("stands only where battles are fought without hexes", () => {
  const places = [...BATTLEFIELD.terrains, ...TRIAL_TERRAINS].filter((terrain) => terrain.props.some(({ prop }) => houses.some(({ id }) => id === prop)));
  expect(places.length).toBeGreaterThan(0);
  expect(places.every(({ id }) => FREE_ONLY.has(id))).toBe(true);
});

/** Places from this far on one side of a middle to as far on the other, near enough to each other to miss nothing. */
function evenly(reach: number): readonly number[] {
  const steps = Math.ceil((2 * reach) / (CELL / 2));
  return Array.from({ length: steps + 1 }, (_, step) => (step / steps) * 2 * reach - reach);
}
