// Build step: records the fighter model's animations into a file the graphics
// card can play back directly, so the browser never animates bones itself.
//
// For every frame of every clip it stores the skinning matrix of each bone (one
// texture row per frame) and the right hand's transform (to place weapons). It
// also copies the model next to it, so the mesh always matches its animation.
// Runs headless in Node from the Vite config before dev and build; skipped when
// the output is already up to date. Run `npm run bake` to force a rebake.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Bump when the output format or the baked content changes. */
export const BAKE_VERSION = 2;

const MODEL_URL = "https://assets.babylonjs.com/meshes/Xbot.glb";
/** Game pose → clip name inside the model. */
const CLIPS = { idle: "idle", walk: "walk", run: "run", crouch: "sneak_pose" };
const HAND_BONE = "mixamorig:RightHand";
/** Babylon's glTF loader keys animations at 60 frames per second. */
const CLIP_FPS = 60;

const META_FILE = "fighter.json";
const DATA_FILE = "fighter.bin";
const MODEL_FILE = "fighter.glb";

/** IEEE 754 half-precision encoding (round to nearest). */
function toHalf(value) {
  const f32 = new Float32Array(1);
  const u32 = new Uint32Array(f32.buffer);
  f32[0] = value;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  const exp = ((x >>> 23) & 0xff) - 127 + 15;
  const mant = x & 0x7fffff;
  if (exp <= 0) {
    if (exp < -10) return sign;
    const m = (mant | 0x800000) >> (1 - exp);
    return sign | ((m + 0x1000) >> 13);
  }
  if (exp >= 31) return sign | 0x7c00;
  return sign | (exp << 10) | ((mant + 0x1000) >> 13);
}

/** World matrices parent-first, so every node sees its parent's current pose. */
function updateWorldMatrices(node) {
  node.computeWorldMatrix(true);
  for (const child of node.getChildren()) updateWorldMatrices(child);
}

function isUpToDate(outDir) {
  const file = join(outDir, META_FILE);
  if (![file, join(outDir, DATA_FILE), join(outDir, MODEL_FILE)].every((f) => existsSync(f))) return false;
  try {
    return JSON.parse(readFileSync(file, "utf8")).version === BAKE_VERSION;
  } catch {
    return false;
  }
}

/**
 * Bakes the fighter animations into outDir (fighter.json + fighter.bin).
 * @param {string} outDir
 * @param {{ force?: boolean, log?: (msg: string) => void }} [options]
 */
export async function bakeFighter(outDir, { force = false, log = console.log } = {}) {
  if (!force && isUpToDate(outDir)) return;
  const started = performance.now();
  // Loaded only when baking, so the up-to-date check stays instant.
  const { LoadAssetContainerAsync, NullEngine, Scene } = await import("@babylonjs/core");
  const { registerBuiltInLoaders } = await import("@babylonjs/loaders/dynamic.js");

  const response = await fetch(MODEL_URL);
  if (!response.ok) throw new Error(`bake: could not download ${MODEL_URL} (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());

  registerBuiltInLoaders();
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const container = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: ".glb" });
  for (const ag of container.animationGroups) ag.stop();

  const skeleton = container.skeletons[0];
  const mesh = container.meshes.find((m) => m.skeleton === skeleton);
  const root = container.rootNodes[0];
  const hand = container.transformNodes.find((n) => n.name === HAND_BONE);
  if (!skeleton || !mesh || !root || !hand) throw new Error("bake: model is missing its skeleton, mesh or hand bone");

  const boneCount = skeleton.bones.length;
  const floatsPerFrame = (boneCount + 1) * 16;
  const skinFrames = [];
  const handFrames = [];
  const clips = {};
  let largest = 0;

  for (const [pose, clipName] of Object.entries(CLIPS)) {
    const ag = container.animationGroups.find((g) => g.name === clipName);
    if (!ag) throw new Error(`bake: clip "${clipName}" not found`);
    const from = Math.floor(ag.from);
    const to = Math.floor(ag.to);
    const start = skinFrames.length;
    ag.start(false, 1, from, to);
    ag.pause();
    for (let frame = from; frame <= to; frame++) {
      ag.goToFrame(frame);
      updateWorldMatrices(root);
      skeleton.prepare(true);
      const matrices = skeleton.getTransformMatrices(mesh);
      if (matrices.length < floatsPerFrame) throw new Error("bake: unexpected bone matrix count");
      const row = Float32Array.from(matrices.subarray(0, floatsPerFrame));
      for (const v of row) largest = Math.max(largest, Math.abs(v));
      skinFrames.push(row);
      handFrames.push(Float32Array.from(hand.getWorldMatrix().m));
    }
    ag.stop();
    clips[pose] = { clip: clipName, start, frames: to - from + 1, fps: CLIP_FPS };
  }
  if (largest > 60000) throw new Error(`bake: matrix value ${largest} does not fit a half float`);

  // Layout: skin matrices as half floats (an RGBA16F texture, one row per frame),
  // then the hand matrices as 32-bit floats.
  const skin = new Uint16Array(skinFrames.length * floatsPerFrame);
  skinFrames.forEach((row, i) => row.forEach((v, j) => (skin[i * floatsPerFrame + j] = toHalf(v))));
  const handOffset = Math.ceil(skin.byteLength / 16) * 16;
  const handData = new Float32Array(handFrames.length * 16);
  handFrames.forEach((m, i) => handData.set(m, i * 16));
  const data = new Uint8Array(handOffset + handData.byteLength);
  data.set(new Uint8Array(skin.buffer), 0);
  data.set(new Uint8Array(handData.buffer), handOffset);

  const meta = {
    version: BAKE_VERSION,
    model: MODEL_FILE,
    source: MODEL_URL,
    boneCount,
    texture: { width: (boneCount + 1) * 4, height: skinFrames.length, byteLength: skin.byteLength },
    hand: { bone: HAND_BONE, byteOffset: handOffset, frames: handFrames.length },
    clips,
  };
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, DATA_FILE), data);
  writeFileSync(join(outDir, MODEL_FILE), bytes);
  writeFileSync(join(outDir, META_FILE), JSON.stringify(meta, null, 2));
  scene.dispose();
  engine.dispose();

  const kb = (data.byteLength / 1024).toFixed(0);
  const ms = (performance.now() - started).toFixed(0);
  log(`[bake] fighter: ${skinFrames.length} frames × ${boneCount} bones, ${kb} KB, ${ms} ms`);
}

// `node scripts/bake-fighter.mjs [outDir]` forces a rebake.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outDir = process.argv[2] ?? join(import.meta.dirname, "..", "public", "baked");
  await bakeFighter(outDir, { force: true });
}
