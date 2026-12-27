import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { cornersOn } from "../support/boneCorners";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** A sole lies this near the ground, in metres. */
const ON_THE_GROUND = 0.05;

let engine: NullEngine;
let scene: Scene;
let models: ModelLibrary;

beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  models = new ModelLibrary(scene, (url) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
});

afterAll(() => {
  scene.dispose();
  engine.dispose();
});

/** How high the lowest corner is that goes with this foot, as the model was made, in metres; infinitely high where there is no foot. */
const soleOf = (meshes: readonly AbstractMesh[], side: string) => Math.min(...cornersOn(meshes, new Set([`foot_${side}`, `ball_${side}`])).map(({ y }) => y));

describe.each(Object.entries(DRESSED_MODELS))("every dressed figure's %s model", (_, figures) => {
  it.each(Object.entries(figures))("stands on both its feet, whatever it wears on them or nothing: %s", async (_id, { body }) => {
    const { meshes } = await models.get(body);
    expect([soleOf(meshes, "l"), soleOf(meshes, "r")].every((height) => height < ON_THE_GROUND)).toBe(true);
  });
});
