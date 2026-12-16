import { Engine, HavokPlugin, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
import havokWasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { skirmishSetupFrom } from "./application/battle/skirmishSetup";
import { composeSkirmish } from "./composition/composeSkirmish";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import type { ModelFiles } from "./presentation/battle/modelCatalogue";
import { modelCatalogue, modelPath } from "./presentation/battle/modelCatalogue";
import type { FighterCrowd } from "./presentation/battle/babylon/fighterCrowd";
import { FlatSurfaces } from "./presentation/battle/babylon/flatSurfaces";
import { CrowdForEffects } from "./presentation/battle/babylon/physics/crowdForEffects";
import { STANDARD_TUNING } from "./presentation/battle/babylon/physics/effectsTuning";
import { RagdollEffects } from "./presentation/battle/babylon/physics/ragdollEffects";
import { RagdollFalls } from "./presentation/battle/babylon/ragdollFalls";
import { TEXTURE_FOLDER } from "./presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "./presentation/battle/babylon/texturedSurfaces";
import { SkirmishScreen } from "./presentation/battle/skirmishScreen";

/** The models the pipeline made, read over HTTP from where the game is served. */
const files: ModelFiles = {
  async made(collection) {
    const response = await fetch(modelPath(collection, "made").replace(/\.glb$/, ".json"));
    return response.ok ? new Set(Object.keys((await response.json()) as object)) : new Set();
  },
  async read(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  },
};

const GRAVITY = new Vector3(0, -9.81, 0);
/** Babylon never steps physics by more than this, in seconds, however long a frame takes. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;

/** Fallen fighters thrown as ragdolls by Havok's physics, only for show: their own dice, so the battle's stay the same. */
function ragdollFalls(havok: Awaited<ReturnType<typeof HavokPhysics>>, seed: number) {
  return (scene: Scene, crowd: FighterCrowd) => {
    scene.enablePhysics(GRAVITY, new HavokPlugin(true, havok));
    const stepSeconds = () => Math.min(scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    return new RagdollFalls(scene, crowd, (fighters, figureOf) => {
      const source = new CrowdForEffects(fighters, figureOf);
      const effects = new RagdollEffects(scene, source, new SeededRandom(seed), performance, STANDARD_TUNING, stepSeconds);
      (window as unknown as Record<string, unknown>)["__effects"] = effects;
      (window as unknown as Record<string, unknown>)["__scene"] = scene; // EXPERIMENT
      return { effects, bodyOf: (body) => source.bodyOf(body) };
    });
  };
}

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
const SEED_RANGE = 4_294_967_296;
const seed = seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE));
const [catalogue, havok] = await Promise.all([modelCatalogue(files), HavokPhysics({ locateFile: () => havokWasm })]);
const screen = new SkirmishScreen(root, (canvas) => new Engine(canvas, true, { stencil: true }, true), (url) => files.read(url), catalogue, {
  surfaces: (scene) => (new URLSearchParams(location.search).has("flat") ? new FlatSurfaces(scene) : new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene))), // EXPERIMENT
  falls: new URLSearchParams(location.search).has("nofalls") ? ((() => ({ update() {}, dispose() {} })) as never) : ragdollFalls(havok, seed), // EXPERIMENT
});
const skirmish = composeSkirmish({ view: screen, random: new SeededRandom(seed), randomFor: (boardSeed) => new SeededRandom(boardSeed) });
screen.connect(skirmish);
skirmish.start();
skirmish.setUp(skirmishSetupFrom(window.location.search));

// Dev tools, only where Vite serves the game for development (npm run dev): never built into the game.
if (import.meta.env.DEV) {
  const [{ DevPanel }, { showInspector }] = await Promise.all([import("./presentation/battle/dev/devPanel"), import("./presentation/battle/babylon/inspector")]);
  new DevPanel(root, screen, skirmish, () => showInspector(screen.stage.scene));
}
