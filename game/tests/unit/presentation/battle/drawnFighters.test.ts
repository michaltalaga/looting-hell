import { Color3, CreateBox, FreeCamera, Matrix, NullEngine, PBRMaterial, Scene, Vector3 } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { drawnForTheViewer } from "../../../../src/presentation/battle/babylon/drawnFighters";
import type { FighterLight } from "../../../../src/presentation/battle/babylon/fighterLight";
import { InstanceBatch } from "../../../../src/presentation/battle/babylon/instanceBatch";
import { withCubeTextures } from "../../support/cubeTextures";

let engine: NullEngine;
let scene: Scene;
let light: FighterLight;

beforeEach(() => {
  engine = withCubeTextures(new NullEngine());
  scene = new Scene(engine);
  light = drawnForTheViewer(scene, new FreeCamera("camera", new Vector3(0, 0, 0), scene));
});

afterEach(() => engine.dispose());

function bodyOf(unlit: boolean): Mesh {
  const body = CreateBox("body", {}, scene);
  const material = new PBRMaterial("paint", scene);
  material.unlit = unlit;
  body.material = material;
  return body;
}

const isLit = (mesh: Mesh) => scene.lights.some((each) => each.isEnabled() && each.canAffectMesh(mesh));
const brightnessOf = (mesh: Mesh) => (mesh.material as PBRMaterial).albedoColor.r;

/** How wide the line round a fighter is that stands this far from the viewer. */
function lineAt(mesh: Mesh, metres: number): number {
  const batch = new InstanceBatch(mesh, { colours: false, settings: false });
  batch.begin();
  batch.add(Matrix.Translation(0, 0, metres));
  batch.finish();
  scene.render();
  return mesh.outlineWidth;
}

describe("fighters that an AI drew", () => {
  it("take no light, as the drawing has its own, but whoever has no drawing does, and whatever they hold", () => {
    const [drawn, modelled, sword] = [bodyOf(true), bodyOf(false), bodyOf(false)];
    light.body(drawn);
    light.body(modelled);
    light.held(sword);
    expect([drawn, modelled, sword].map(isLit)).toEqual([false, true, true]);
  });

  it("have one shader for as many lamps as there are, also once more models have loaded", () => {
    const drawn = bodyOf(true);
    light.body(drawn);
    const material = drawn.material as PBRMaterial;
    // What the glTF loader does to every material with each model.
    material.maxSimultaneousLights = Math.max(material.maxSimultaneousLights, 9);
    expect(material.maxSimultaneousLights).toBe(0);
  });

  it("go dark with the light of the others", () => {
    const drawn = bodyOf(true);
    light.body(drawn);
    const before = brightnessOf(drawn);
    light.dim(0.25);
    expect(brightnessOf(drawn)).toBeCloseTo(before / 4);
    light.dim(1);
    expect(brightnessOf(drawn)).toBeCloseTo(before);
  });

  it("look alike in a bright picture and a dark one, and as drawn in a picture that is left as it is", () => {
    const [plain, bright, brighter] = [bodyOf(true), bodyOf(true), bodyOf(true)];
    const grading = scene.imageProcessingConfiguration;
    light.body(plain);
    grading.toneMappingEnabled = true;
    grading.exposure = 1.5;
    light.body(bright);
    grading.exposure = 3;
    light.body(brighter);
    expect(brightnessOf(plain)).toBe(1);
    expect(brightnessOf(bright)).toBeCloseTo(2 * brightnessOf(brighter));
  });

  it("all have a dark line round them, as wide in the picture from near as from further, but never too wide for a hand", () => {
    const near = bodyOf(true);
    const sword = bodyOf(false);
    light.body(near);
    light.held(sword);
    expect([near, sword].every(({ renderOutline, outlineColor }) => renderOutline && outlineColor.toLuminance() < Color3.Gray().toLuminance() / 4)).toBe(true);
    const [close, further, farthest] = [lineAt(near, 1), lineAt(sword, 2), lineAt(near, 500)];
    expect(further).toBeCloseTo(2 * close);
    expect(farthest).toBeLessThan(0.05);
  });

  it("leave nothing behind with the stage", () => {
    light.body(bodyOf(false));
    light.dispose();
    expect(scene.lights).toHaveLength(0);
    expect(scene.onBeforeRenderObservable.hasObservers()).toBe(false);
  });
});
