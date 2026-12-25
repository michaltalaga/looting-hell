import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene, VertexBuffer } from "@babylonjs/core";
import type { AbstractMesh } from "@babylonjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** Corners go with one bone for more than this share where they are part of it. */
const MOSTLY = 0.5;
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
function soleOf(meshes: readonly AbstractMesh[], side: string): number {
  const foot = new Set([`foot_${side}`, `ball_${side}`]);
  return Math.min(...meshes.flatMap((mesh) => {
    const read = (kind: string) => mesh.getVerticesData(kind) ?? [];
    const [places, bones, shares] = [read(VertexBuffer.PositionKind), read(VertexBuffer.MatricesIndicesKind), read(VertexBuffer.MatricesWeightsKind)];
    const isFoot = (corner: number) => [0, 1, 2, 3].reduce((sum, at) => sum + (foot.has(mesh.skeleton?.bones[bones[corner * 4 + at]!]?.name ?? "") ? shares[corner * 4 + at]! : 0), 0) > MOSTLY;
    return Array.from({ length: places.length / 3 }, (_, corner) => corner).filter(isFoot).map((corner) => places[corner * 3 + 1]!);
  }));
}

describe.each(Object.entries(DRESSED_MODELS))("every dressed figure's %s model", (_, figures) => {
  it.each(Object.entries(figures))("stands on both its feet, whatever it wears on them or nothing: %s", async (_id, { body }) => {
    const { meshes } = await models.get(body);
    expect([soleOf(meshes, "l"), soleOf(meshes, "r")].every((height) => height < ON_THE_GROUND)).toBe(true);
  });
});
