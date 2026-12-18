import { Engine, HavokPlugin, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import HavokPhysics from "@babylonjs/havok";
import havokWasm from "@babylonjs/havok/lib/esm/HavokPhysics.wasm?url";
import { skirmishSetupFrom } from "./application/battle/skirmishSetup";
import { composeSkirmish } from "./composition/composeSkirmish";
import { SeededRandom } from "./infrastructure/random/seededRandom";
import { seedFrom } from "./infrastructure/random/urlSeed";
import { KeyValueSettingStore } from "./infrastructure/storage/keyValueSettingStore";
import { AS_MADE } from "./domain/model/artStyle";
import { SURFACE_TEXTURES, startingStyle } from "./presentation/battle/artStyles";
import { LOOTING_HELL } from "./themes/lootingHell/lootingHellTheme";
import type { ModelFiles } from "./presentation/battle/modelCatalogue";
import { modelCatalogue, modelPath } from "./presentation/battle/modelCatalogue";
import { NightAtmosphere } from "./presentation/battle/babylon/atmosphere/nightAtmosphere";
import type { FighterCrowd } from "./presentation/battle/babylon/fighterCrowd";
import { FlatSurfaces } from "./presentation/battle/babylon/flatSurfaces";
import { softSpot } from "./presentation/battle/babylon/atmosphere/softSpots";
import { BlastFlashes } from "./presentation/battle/babylon/physics/blastFlashes";
import { STANDARD_BLAST } from "./presentation/battle/babylon/physics/blastPlan";
import { CrowdForEffects } from "./presentation/battle/babylon/physics/crowdForEffects";
import { STANDARD_TUNING } from "./presentation/battle/babylon/physics/effectsTuning";
import { RagdollEffects } from "./presentation/battle/babylon/physics/ragdollEffects";
import { RagdollFalls } from "./presentation/battle/babylon/ragdollFalls";
import { TEXTURE_FOLDER } from "./presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "./presentation/battle/babylon/texturedSurfaces";
import { StageStyler } from "./presentation/battle/babylon/stageStyler";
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

const SETTINGS_PREFIX = "looting-hell.";
/** The setting that keeps the battlefield's look chosen last; `?look=` in the address asks for one. */
const LOOK_SETTING = "skirmish-look";

const GRAVITY = new Vector3(0, -9.81, 0);
/** Babylon never steps physics by more than this, in seconds, however long a frame takes. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;

/** Fallen fighters thrown as ragdolls by Havok's physics, and bombs bursting, only for show: their own dice, so the battle's stay the same. */
function ragdollFalls(havok: Awaited<ReturnType<typeof HavokPhysics>>, seed: number) {
  return (scene: Scene, crowd: FighterCrowd) => {
    scene.enablePhysics(GRAVITY, new HavokPlugin(true, havok));
    const stepSeconds = () => Math.min(scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    const bursts = new BlastFlashes(scene, softSpot(scene));
    return new RagdollFalls(
      scene,
      crowd,
      (fighters, figureOf) => {
        const source = new CrowdForEffects(fighters, figureOf);
        return { effects: new RagdollEffects(scene, source, new SeededRandom(seed), performance, STANDARD_TUNING, stepSeconds), bodyOf: (body) => source.bodyOf(body) };
      },
      { burst: (at) => bursts.at(at), rule: STANDARD_BLAST },
    );
  };
}

const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
const SEED_RANGE = 4_294_967_296;
const seed = seedFrom(window.location.search, () => crypto.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * SEED_RANGE));
/** The game's page the player came from, such as their camp, for the back link; the title screen otherwise. */
const cameFrom = document.referrer !== "" && new URL(document.referrer).origin === window.location.origin ? document.referrer : "./";
const [catalogue, havok] = await Promise.all([modelCatalogue(files), HavokPhysics({ locateFile: () => havokWasm })]);
const screen = new SkirmishScreen(root, (canvas) => new Engine(canvas, true, { stencil: true }, true), (url) => files.read(url), catalogue, {
  surfaces: (scene) => new TexturedSurfaces(scene, TEXTURE_FOLDER, new FlatSurfaces(scene)),
  falls: ragdollFalls(havok, seed),
  atmosphere: (stage) => new NightAtmosphere(stage, { bloom: true }),
  styling: (rig) => new StageStyler(rig, SURFACE_TEXTURES),
}, cameFrom);
const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
/** The game as made, then each style to try. */
const styles = [AS_MADE, ...(LOOTING_HELL.artStyles ?? [])];
screen.offerStyles(styles, startingStyle(styles, new URLSearchParams(window.location.search).get("look"), settings.read(LOOK_SETTING)), (id) => settings.write(LOOK_SETTING, id));
const skirmish = composeSkirmish({ view: screen, random: new SeededRandom(seed), randomFor: (boardSeed) => new SeededRandom(boardSeed) });
screen.connect(skirmish);
skirmish.start();
skirmish.setUp(skirmishSetupFrom(window.location.search));

// Dev tools, only where Vite serves the game for development (npm run dev): never built into the game.
if (import.meta.env.DEV) {
  const [{ DevPanel }, { showInspector }] = await Promise.all([import("./presentation/battle/dev/devPanel"), import("./presentation/battle/babylon/inspector")]);
  new DevPanel(root, screen, skirmish, () => showInspector(screen.stage.scene));
}
