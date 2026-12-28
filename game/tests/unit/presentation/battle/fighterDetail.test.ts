import { ArcRotateCamera, NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { engineVector } from "../../../../src/presentation/battle/babylon/engineSpace";
import { FAR_BELOW_PIXELS, farBySize, screenHeight } from "../../../../src/presentation/battle/babylon/fighterDetail";
import { Vector3 } from "../../../../src/presentation/space/vector3";

let engines: NullEngine[];

/** A camera this far from the ground's middle, on a screen this many pixels tall. */
function cameraOn(renderHeight: number, radius = 5): { engine: NullEngine; camera: ArcRotateCamera } {
  const engine = new NullEngine({ renderWidth: renderHeight * 2, renderHeight, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 });
  engines.push(engine);
  return { engine, camera: new ArcRotateCamera("camera", 0, 0.8, radius, engineVector(Vector3.Zero()), new Scene(engine)) };
}

beforeEach(() => {
  engines = [];
});

afterEach(() => engines.forEach((engine) => engine.dispose()));

describe("how much detail a fighter gets", () => {
  it("knows a fighter looks smaller the farther it stands, and bigger through a narrower view", () => {
    const { engine, camera } = cameraOn(1080);
    const near = screenHeight(camera, engine, Vector3.Zero());
    expect(screenHeight(camera, engine, new Vector3(0, 0, 20))).toBeLessThan(near);
    camera.fov /= 2;
    expect(screenHeight(camera, engine, Vector3.Zero())).toBeGreaterThan(near);
  });

  it("gives the simple copy only to fighters that look shorter than its detail can show", () => {
    const { engine, camera } = cameraOn(1080);
    const isFar = farBySize(camera, engine);
    expect(screenHeight(camera, engine, Vector3.Zero())).toBeGreaterThan(FAR_BELOW_PIXELS);
    expect(isFar(Vector3.Zero())).toBe(false);
    camera.radius = 40;
    // The camera moves to its new place when its view is worked out, as it is for every frame drawn.
    camera.getViewMatrix(true);
    expect(isFar(Vector3.Zero())).toBe(true);
    // On a screen with eight times the pixels, the same fighter shows more detail.
    const sharper = cameraOn(1080 * 8, 40);
    sharper.camera.getViewMatrix(true);
    expect(farBySize(sharper.camera, sharper.engine)(Vector3.Zero())).toBe(false);
  });
});
