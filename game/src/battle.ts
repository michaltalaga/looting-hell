import { Engine } from "@babylonjs/core";
import { skirmishSetupFrom } from "./application/battle/skirmishSetup";
import { composeSkirmish } from "./composition/composeSkirmish";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import type { ModelFiles } from "./presentation/battle/modelCatalogue";
import { modelCatalogue, modelPath } from "./presentation/battle/modelCatalogue";
import { FlatSurfaces } from "./presentation/battle/babylon/flatSurfaces";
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

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
const SEED_RANGE = 4_294_967_296;
const seed = seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE));
const screen = new SkirmishScreen(root, (canvas) => new Engine(canvas, true, { stencil: true }, true), (url) => files.read(url), await modelCatalogue(files), (scene) => new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene)));
const skirmish = composeSkirmish({ view: screen, random: new SeededRandom(seed), randomFor: (boardSeed) => new SeededRandom(boardSeed) });
screen.connect(skirmish);
skirmish.start();
skirmish.setUp(skirmishSetupFrom(window.location.search));

// Dev tools, only where Vite serves the game for development (npm run dev): never built into the game.
if (import.meta.env.DEV) {
  const [{ DevPanel }, { showInspector }] = await Promise.all([import("./presentation/battle/dev/devPanel"), import("./presentation/battle/babylon/inspector")]);
  new DevPanel(root, screen, skirmish, () => showInspector(screen.stage.scene));
}
