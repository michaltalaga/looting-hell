import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FreeCamera, HavokPlugin, LoadAssetContainerAsync, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import HavokPhysics from "@babylonjs/havok";
import type { HavokPhysicsWithBindings } from "@babylonjs/havok";
import { bakeBody } from "../../../../../src/presentation/battle/babylon/physics/bench/bakeBody.ts";
import type { BakedModel } from "../../../../../src/presentation/battle/babylon/physics/bench/bakeBody.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../..");
const GRAVITY = new Vector3(0, -9.81, 0);
/** One physics step, as at 60 frames a second. */
export const STEP = 1 / 60;

let havok: Promise<HavokPhysicsWithBindings> | undefined;

/** Havok's engine, loaded once for all tests from the package's own file (Node can't fetch it). */
function loadHavok(): Promise<HavokPhysicsWithBindings> {
  const wasm = readFileSync(resolve(GAME, "node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm"));
  havok ??= HavokPhysics({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) });
  return havok;
}

/**
 * A headless scene with Havok's physics and gravity, and a camera so it can be rendered. Each
 * render moves the physics on by one fixed step, whatever the time between renders.
 */
export async function physicsScene(): Promise<Scene> {
  const scene = new Scene(new NullEngine());
  new FreeCamera("camera", new Vector3(0, 2, -10), scene);
  scene.enablePhysics(GRAVITY, new HavokPlugin(false, await loadHavok()));
  return scene;
}

/** Renders `frames` frames, each a physics step of a sixtieth of a second. */
export function renderFrames(scene: Scene, frames: number): void {
  for (let frame = 0; frame < frames; frame++) scene.render();
}

/** A body model of the game, loaded and baked as the crowd bakes it. */
export async function bakedModel(scene: Scene, body = "man"): Promise<BakedModel> {
  const file = new Uint8Array(readFileSync(resolve(GAME, `public/models/bodies/${body}.glb`)));
  const container = await LoadAssetContainerAsync(file, scene, { pluginExtension: ".glb", name: body });
  return bakeBody(body, container);
}
