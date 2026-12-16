import { DynamicTexture, Engine, HavokPlugin, LoadAssetContainerAsync, PointerEventTypes, Vector3 } from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import HavokPhysics from "@babylonjs/havok";
import havokWasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { STANDARD_TUNING } from "./presentation/battle/babylon/physics/effectsTuning";
import { RagdollEffects } from "./presentation/battle/babylon/physics/ragdollEffects";
import { bakeBody } from "./presentation/battle/babylon/physics/bench/bakeBody";
import { BlastBench } from "./presentation/battle/babylon/physics/bench/blastBench";
import { BlastFlashes } from "./presentation/battle/babylon/physics/bench/blastFlashes";
import { benchBoard } from "./presentation/battle/babylon/physics/bench/benchBoard";
import { benchFighters } from "./presentation/battle/babylon/physics/bench/benchFighters";
import { BenchHud, readingsText } from "./presentation/battle/babylon/physics/bench/benchHud";
import { benchView } from "./presentation/battle/babylon/physics/bench/benchView";
import { StandInCrowd } from "./presentation/battle/babylon/physics/bench/standInCrowd";

/** The physics test bench's composition root: a crowd on a board, bombs, and the cost of what follows. */

const GRAVITY = new Vector3(0, -9.81, 0);
const FIGHTERS = 100;
const MOST_FIGHTERS = 2000;
const DEFAULT_SEED = 7;
/** Babylon never steps physics by more than this, in seconds, however long a frame takes. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;
const HUD_EVERY_MS = 250;
const FLARE_SIZE = 64;
const BLAST = { tearRadius: 1.6, throwRadius: 6, mostTorn: 5, mostThrown: 20, speed: 11, lift: 0.55 };

function numberParam(params: URLSearchParams, name: string, fallback: number, most: number): number {
  const value = Number(params.get(name));
  return Number.isInteger(value) && value > 0 ? Math.min(value, most) : fallback;
}

/** A soft round spot for the blast's particles, drawn once. */
function flare(scene: ReturnType<typeof benchView>): DynamicTexture {
  const texture = new DynamicTexture("flare", FLARE_SIZE, scene, false);
  const context = texture.getContext();
  const half = FLARE_SIZE / 2;
  const glow = context.createRadialGradient(half, half, 0, half, half, half);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.4, "rgba(255,255,255,0.6)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, FLARE_SIZE, FLARE_SIZE);
  texture.hasAlpha = true;
  texture.update();
  return texture;
}

async function start(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const root = document.getElementById("bench")!;
  const canvas = document.createElement("canvas");
  canvas.className = "bench-canvas";
  canvas.dataset["testid"] = "bench-canvas";
  root.append(canvas);
  const engine = new Engine(canvas, true);
  const scene = benchView(engine, canvas);
  scene.enablePhysics(GRAVITY, new HavokPlugin(true, await HavokPhysics({ locateFile: () => havokWasm })));
  benchBoard(scene);
  const model = bakeBody("man", await LoadAssetContainerAsync("/models/bodies/man.glb", scene));
  const random = new SeededRandom(numberParam(params, "seed", DEFAULT_SEED, Number.MAX_SAFE_INTEGER));
  const crowd = new StandInCrowd(scene, model, benchFighters(random, model, numberParam(params, "fighters", FIGHTERS, MOST_FIGHTERS)), () => performance.now() / MS_PER_SECOND);
  const effects = new RagdollEffects(scene, crowd, random, performance, STANDARD_TUNING, () => Math.min(engine.getDeltaTime() / MS_PER_SECOND, LONGEST_STEP));
  effects.prepare(model.body);
  const bench = new BlastBench(crowd, effects, new BlastFlashes(scene, flare(scene)), random, BLAST);
  const hud = new BenchHud(root, {
    bomb: () => bench.bombAnywhere(),
    carpetBomb: () => bench.carpetBomb(),
    copyNumbers: () => void navigator.clipboard?.writeText(readingsText(bench.readings())),
  });
  scene.onPointerObservable.add((pointer) => {
    const hit = pointer.pickInfo;
    if (pointer.type === PointerEventTypes.POINTERTAP && hit?.hit && hit.pickedPoint) bench.bomb({ x: hit.pickedPoint.x, z: hit.pickedPoint.z });
  });
  let shownAt = 0;
  engine.runRenderLoop(() => {
    scene.render();
    bench.frame(engine.getDeltaTime());
    if (performance.now() - shownAt < HUD_EVERY_MS) return;
    shownAt = performance.now();
    hud.show(bench.readings());
  });
  window.addEventListener("resize", () => engine.resize());
  root.dataset["ready"] = "true";
}

void start();
