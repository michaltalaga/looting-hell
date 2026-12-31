import type { AbstractMesh } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import { MADE_LOOKS } from "../../../src/themes/lootingHell/figures/dressedLooks";
import { DRESSED_MODELS } from "../../../src/themes/lootingHell/figures/dressedModels";
import { cornersOn } from "../support/boneCorners";
import { sceneOfModels } from "../support/sceneOfModels";

/** A sole lies this near the ground, in metres. */
const ON_THE_GROUND = 0.05;

const { library: models } = sceneOfModels(afterAll);

/** How high the lowest corner is that goes with this foot, as the model was made, in metres; infinitely high where there is no foot. */
const soleOf = (meshes: readonly AbstractMesh[], side: string) => Math.min(...cornersOn(meshes, new Set([`foot_${side}`, `ball_${side}`])).map(({ y }) => y));

describe.each(MADE_LOOKS)("every dressed figure's %s model", (look) => {
  it.each(Object.entries(DRESSED_MODELS[look]))("stands on both its feet, whatever it wears on them or nothing: %s", async (_id, { body }) => {
    const { meshes } = await models.get(body);
    expect([soleOf(meshes, "l"), soleOf(meshes, "r")].every((height) => height < ON_THE_GROUND)).toBe(true);
  });
});
