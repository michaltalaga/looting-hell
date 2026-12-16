import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FreeCamera, HavokPlugin, NullEngine, Scene, Vector3 } from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
import type { HavokPhysicsWithBindings } from "@babylonjs/havok";
import { bakeBody } from "../../../../../src/presentation/battle/babylon/bakedBody.ts";
import type { BakedBody } from "../../../../../src/presentation/battle/babylon/bakedBody.ts";
import { FighterCrowd } from "../../../../../src/presentation/battle/babylon/fighterCrowd.ts";
import { ModelLibrary } from "../../../../../src/presentation/battle/babylon/modelLibrary.ts";
import { BenchCrowd } from "../../../../../src/presentation/battle/babylon/physics/bench/benchCrowd.ts";
import { standingFighter } from "../../../../../src/presentation/battle/babylon/physics/bench/benchFighters.ts";
import { CrowdForEffects, effectsBodyOf } from "../../../../../src/presentation/battle/babylon/physics/crowdForEffects.ts";
import type { EffectsBody } from "../../../../../src/presentation/battle/babylon/physics/effectsCrowd.ts";
import type { FighterFigure } from "../../../../../src/presentation/battle/fighterFigure.ts";
import { modelPath } from "../../../../../src/presentation/battle/modelCatalogue.ts";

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

/** The clips the crowd plays. */
const PLAYED = new Set(["idle", "walk", "attack", "death"]);

/** The game's models, read from the files it serves. */
export function modelLibrary(scene: Scene): ModelLibrary {
  return new ModelLibrary(scene, async (url) => new Uint8Array(readFileSync(resolve(GAME, "public", url))));
}

/** A body model of the game baked as the crowd bakes it, and as the effects see it. */
export interface TestModel {
  readonly baked: BakedBody;
  readonly body: EffectsBody;
  readonly clips: BakedBody["clips"];
}

export async function bakedModel(scene: Scene, body = "man"): Promise<TestModel> {
  const url = modelPath("bodies", body);
  const baked = bakeBody(url, await modelLibrary(scene).get(url), scene, PLAYED);
  return { baked, body: effectsBodyOf(baked), clips: baked.clips };
}

/** Every part of the man's body, shown untinted, holding nothing. */
export const MAN: FighterFigure = { body: modelPath("bodies", "man"), show: ["body", "head", "eyes", "shirt", "trousers", "boots"], tints: {}, held: [] };

/** A crowd as the battle draws it, of idle fighters two metres apart along X, ready for effects to take over. */
export interface DrawnFighters {
  readonly fighterCrowd: FighterCrowd;
  readonly crowd: BenchCrowd;
  readonly source: CrowdForEffects;
}

export async function drawnFighters(scene: Scene, ids: readonly string[], figure = MAN): Promise<DrawnFighters> {
  const fighterCrowd = new FighterCrowd(scene, modelLibrary(scene));
  const crowd = new BenchCrowd(fighterCrowd, ids.map((id, index) => ({ fighter: standingFighter(id, { x: index * 2, z: 0 }, 0, "idle"), figure })));
  crowd.draw(0);
  await fighterCrowd.settled();
  crowd.draw(0);
  return { fighterCrowd, crowd, source: new CrowdForEffects(crowd, (id) => crowd.figureOf(id)) };
}
