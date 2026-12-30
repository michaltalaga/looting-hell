import { afterAll, describe, expect, it } from "vitest";
import { obstaclesOf } from "../../../src/domain/battle/board";
import { covers, footprintOver } from "../../../src/domain/battle/footprint";
import type { Point } from "../../../src/domain/battle/point";
import { FreeSpace } from "../../../src/rules/battle/free/freeSpace";
import { BATTLEFIELD } from "../../../src/themes/lootingHell/battlefield";
import { sceneOfModels } from "../support/sceneOfModels";
import { evenly, stoodBy } from "../support/stoodGround";

/** How far from their middle a fighter's legs go, in metres. */
const LEGS = 0.15;
/** How much ground there is round such a prop on every side, in metres. */
const ROUND_IT = 4;

const { library } = sceneOfModels(afterAll);
const onFeet = BATTLEFIELD.props.filter(({ feet }) => feet);

describe.each(onFeet.map((prop) => [prop.id, prop] as const))("a prop that stands on several feet: %s", (_, prop) => {
  const middle: Point = { x: prop.size.width / 2 + ROUND_IT, z: prop.size.depth / 2 + ROUND_IT };
  const space = new FreeSpace({ width: middle.x * 2, depth: middle.z * 2, obstacles: obstaclesOf(prop, middle, 0, 0), floors: [], stairs: [] });
  const under = footprintOver({ x0: ROUND_IT, x1: ROUND_IT + prop.size.width, z0: ROUND_IT, z1: ROUND_IT + prop.size.depth });

  it("has nothing of its model standing where fighters may", async () => {
    const stood = await stoodBy(library, prop);
    const legs = evenly(LEGS).flatMap((x) => evenly(LEGS).map((z) => ({ x, z }))).filter(({ x, z }) => Math.hypot(x, z) <= LEGS);
    expect(space.cells.filter((at) => legs.some(({ x, z }) => stood.has({ x: at.x + x - middle.x, z: at.z + z - middle.z })))).toEqual([]);
  });

  it("lets fighters in between them, to every place there is", () => {
    const between = space.cells.filter((at) => covers(under, at));
    expect(between.length).toBeGreaterThan(0);
    expect(space.joinedTo([space.cells[0]!], () => true)).toHaveLength(space.cells.length);
  });
});
