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
import { themeCampBuildings } from "./lootingHell/camp/campBuildings.ts";
import { MODELLED_CAMP, PAINTED_CAMP, campGrid } from "./lootingHell/camp/campDesign.ts";
import { HORSESHOE_PLANNER } from "../src/presentation/camp/campPlan.ts";
import { kitDesign } from "./lootingHell/fighters/kit/kitDesign.ts";
import { QUATERNIUS_KIT } from "./lootingHell/fighters/kit/quaterniusKit.ts";
import { lootingHellPanels, stageViewer } from "./lootingHell/looks/panels.ts";
import { themeCheck } from "./lootingHell/themeCheck.ts";
import { UI_COMPONENT_PANEL } from "./lootingHell/uiKit/componentPanel.ts";
import "./admin.css";

/** The editor's composition root: the game's ruleset and checks, its panels, and the content and made files behind the local server. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const ruleset = standardRuleset();
const http = (url: string, init?: RequestInit) => fetch(url, init);
const jobs = new HttpJobs(JOBS_API, http);
const madeFiles = new HttpMadeFiles(MADE_API, http, jobs);
const makeEngine = (canvas: HTMLCanvasElement) => new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true);
const loadModel = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
const panels = [...lootingHellPanels(makeEngine, loadModel), UI_COMPONENT_PANEL];
/** How Generate makes fighters: from Quaternius's ready-made pieces. Another design here makes them another way. */
const fighters = kitDesign(QUATERNIUS_KIT);
/** How Generate makes each warband's camp: painted, and in 3D, the game switching between them. */
const camps = [PAINTED_CAMP, MODELLED_CAMP].map((design) => campGrid(design, themeCampBuildings(LOOTING_HELL), HORSESHOE_PLANNER));
const content = lootingHellContent(ruleset.stats, themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS)), fighters, camps, panels);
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
