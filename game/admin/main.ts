import { composeBattlefield } from "../src/composition/composeBattlefield.ts";
import { FIRST_TRIAL_LOOK, trialLooks } from "../src/composition/composeTrial.ts";
import { SeededRandom } from "../src/infrastructure/random/seededRandom.ts";
import { KeyValueSettingStore } from "../src/infrastructure/storage/keyValueSettingStore.ts";
import { boardEngine } from "../src/presentation/battle/babylon/boardEngine.ts";
import { startingStyle } from "../src/presentation/battle/stylePicker.ts";
import { EffectRegistry } from "../src/rules/effects/effectRegistry.ts";
import { STANDARD_EFFECT_HANDLERS } from "../src/rules/effects/handlers.ts";
import { standardRuleset } from "../src/rules/standard/standardRuleset.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { Engine } from "@babylonjs/core";
import { CONTENT_API, DRAFTS_API, JOBS_API, MADE_API, SOURCES_API } from "./editor/api.ts";
import { GRIDS_API } from "./editor/grids.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { canvasPictureColours } from "./editor/infrastructure/canvasPictureColours.ts";
import { HttpContentStore } from "./editor/infrastructure/httpContentStore.ts";
import { HttpDrafts } from "./editor/infrastructure/httpDrafts.ts";
import { HttpGrids } from "./editor/infrastructure/httpGrids.ts";
import { HttpJobs } from "./editor/infrastructure/httpJobs.ts";
import { HttpMadeFiles, POLL_MS } from "./editor/infrastructure/httpMadeFiles.ts";
import { HttpSourceFiles } from "./editor/infrastructure/httpSourceFiles.ts";
import { EditorApp, placeFromHash } from "./editor/view/editorApp.ts";
import { hashPlaces } from "./editor/view/hashPlaces.ts";
import { Workspace } from "./editor/workspace.ts";
import { lootingHellContent } from "./lootingHell/content.ts";
import { drawnDesign } from "./lootingHell/fighters/drawn/drawnDesign.ts";
import { battlefieldPanel } from "./lootingHell/terrain/battlefieldPanel.ts";
import { lootingHellPanels, stageViewer } from "./lootingHell/looks/panels.ts";
import { themeCheck } from "./lootingHell/themeCheck.ts";
import { UI_COMPONENT_PANEL } from "./lootingHell/uiKit/componentPanel.ts";
import { VersionChoice } from "./stage/versions.ts";
import "./admin.css";

/** The editor's composition root: the game's ruleset and checks, its panels, and the content and made files behind the local server. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const SETTINGS_PREFIX = "looting-hell.";

const ruleset = standardRuleset();
const settings = new KeyValueSettingStore(window.localStorage, SETTINGS_PREFIX);
const http = (url: string, init?: RequestInit) => fetch(url, init);
const jobs = new HttpJobs(JOBS_API, http);
const madeFiles = new HttpMadeFiles(MADE_API, http, jobs);
const makeEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true);
const loadModel = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
/** Full quality or pixel art, for every 3D view alike. */
const version = new VersionChoice();
/** Battlefields as a mission opens on them: in the look it opens in, and in the pixel look closest to being chosen. */
const battlefields = battlefieldPanel({
  makeEngine: boardEngine,
  make: (terrain, props, number) => composeBattlefield(terrain, props, new SeededRandom(number)),
  looks: (modelUrl, opening) => {
    const looks = trialLooks({ read: loadModel, modelUrl, settings }, opening).grimdark;
    return { full: startingStyle(looks, FIRST_TRIAL_LOOK, null), pixel: startingStyle(looks, "pixel-3", null) };
  },
  versions: version,
});
const panels = [...lootingHellPanels(makeEngine, loadModel, version), battlefields, UI_COMPONENT_PANEL];
/** How Generate makes fighters: drawn by AI in four views and made 3D from them. Another design here makes them another way (`kitDesign(QUATERNIUS_KIT)` dresses a ready-made body). */
const fighters = drawnDesign();
const content = lootingHellContent(ruleset, themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS)), fighters, panels);
const workspace = new Workspace(content, new HttpContentStore(CONTENT_API, http));

try {
  await workspace.load();
  const app = new EditorApp(workspace, hashPlaces(window), {
    made: madeFiles,
    jobs,
    files: new HttpSourceFiles(SOURCES_API, http),
    drafts: new HttpDrafts(DRAFTS_API, http, jobs),
    grids: new HttpGrids(GRIDS_API, http, jobs),
    links: [{ label: "Concept art", href: "/gallery.html" }],
    sections: new BrowserOpenSections(window.localStorage),
    viewer: stageViewer(makeEngine, loadModel),
    colours: canvasPictureColours(document),
  });
  await app.readMadeFiles();
  app.mount(root);
  await app.readJobs();
  // Jobs go on in the background, also those started before the page was opened: the page keeps asking how they go.
  setInterval(() => void app.readJobs().catch(() => undefined), POLL_MS);
  window.addEventListener("hashchange", () => {
    const place = placeFromHash(window.location.hash);
    if (place) app.go(place);
  });
  window.addEventListener("beforeunload", (event) => {
    if (workspace.unsavedCount() > 0) event.preventDefault();
  });
} catch (error) {
  root.textContent = `The content couldn't be read: ${error instanceof Error ? error.message : String(error)}`;
}
