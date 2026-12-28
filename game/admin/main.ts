import { startingChoice } from "../src/application/options/choiceOption.ts";
import { problemsOfBattlefield } from "../src/composition/battlefieldProviders.ts";
import { composeBattlefield } from "../src/composition/composeBattlefield.ts";
import { GAME_LOOKS } from "../src/composition/gameLooks.ts";
import { looksByMood } from "../src/composition/looksByMood.ts";
import { SeededRandom } from "../src/infrastructure/random/seededRandom.ts";
import { babylonCanvases } from "../src/presentation/battle/babylon/babylonCanvas.ts";
import { webglStudioCanvas } from "../src/presentation/battle/babylon/studioCanvas.ts";
import { webglEngine } from "../src/presentation/battle/babylon/webglEngine.ts";
import { isAutomated } from "../src/presentation/dom/automatedBrowser.ts";
import { tellGame } from "../src/presentation/dom/editorFrame/editorNews.ts";
import { Tooltip } from "../src/presentation/dom/tooltip/tooltip.ts";
import { EffectRegistry } from "../src/rules/effects/effectRegistry.ts";
import { STANDARD_EFFECT_HANDLERS } from "../src/rules/effects/handlers.ts";
import { standardRuleset } from "../src/rules/standard/standardRuleset.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { LOOTING_HELL_SOUNDS } from "../src/themes/lootingHell/sounds.ts";
import { AFTER_SAVE_API, CONTENT_API, DRAFTS_API, JOBS_API, MADE_API, SOURCES_API } from "./editor/api.ts";
import { GRIDS_API } from "./editor/grids.ts";
import { BrowserOpenSections } from "./editor/infrastructure/browserOpenSections.ts";
import { canvasPictureColours } from "./editor/infrastructure/canvasPictureColours.ts";
import { HttpAfterSave } from "./editor/infrastructure/httpAfterSave.ts";
import { HttpContentStore } from "./editor/infrastructure/httpContentStore.ts";
import { HttpDrafts } from "./editor/infrastructure/httpDrafts.ts";
import { HttpGrids } from "./editor/infrastructure/httpGrids.ts";
import { HttpJobs, POLL_MS } from "./editor/infrastructure/httpJobs.ts";
import { HttpMadeFiles } from "./editor/infrastructure/httpMadeFiles.ts";
import { HttpSourceFiles } from "./editor/infrastructure/httpSourceFiles.ts";
import type { Json } from "./editor/json.ts";
import { isJsonObject } from "./editor/json.ts";
import { EditorApp, placeFromHash } from "./editor/view/editorApp.ts";
import { editorTips } from "./editor/view/editorTips.ts";
import { hashPlaces } from "./editor/view/hashPlaces.ts";
import { Workspace } from "./editor/workspace.ts";
import { lootingHellContent } from "./lootingHell/content.ts";
import { drawnDesign } from "./lootingHell/fighters/drawn/drawnDesign.ts";
import { GAME_VERSIONS, PLACE_VERSIONS } from "./lootingHell/looks/gameLooks.ts";
import { lootingHellPanels, stageViewer } from "./lootingHell/looks/panels.ts";
import { fighterPictures } from "./lootingHell/looks/pictures.ts";
import { IN_GAME_MADE_FROM, MadePixelFigures } from "./lootingHell/looks/pixelFigures.ts";
import { soundPanel } from "./lootingHell/sounds/soundPanel.ts";
import { battlefieldPanel } from "./lootingHell/terrain/battlefieldPanel.ts";
import { themeCheck } from "./lootingHell/themeCheck.ts";
import { UI_COMPONENT_PANEL } from "./lootingHell/uiKit/componentPanel.ts";
import { FigurePictures } from "./stage/figurePictures.ts";
import "./admin.css";
import { messageOf } from "./editor/messageOf.ts";

/** The editor's composition root: the game's ruleset and checks, its panels, and the content and made files behind the local server. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");
new Tooltip(document, editorTips);

const ruleset = standardRuleset();
const http = (url: string, init?: RequestInit) => fetch(url, init);
const jobs = new HttpJobs(JOBS_API, http);
const madeFiles = new HttpMadeFiles(MADE_API, http, jobs);
const loadModel = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
/** Battlefields as a mission opens on them, in the look it opens in and in its pixel looks. */
const battlefields = battlefieldPanel({
  drawOn: babylonCanvases(webglEngine),
  sizes: LOOTING_HELL.battlefield?.sizes ?? [],
  make: (terrain, props, number, size) => composeBattlefield(terrain, props, new SeededRandom(number), size),
  looks: (modelUrl, opening) => {
    const looks = looksByMood({ read: loadModel, modelUrl }, opening).grimdark;
    return (version) => startingChoice(looks, version === PLACE_VERSIONS[0] ? GAME_LOOKS[0].id : version.id, null);
  },
  versions: PLACE_VERSIONS,
});
/** What the game's own models of dressed figures for pixel art were made from. */
const madeInGame = (await (await fetch(IN_GAME_MADE_FROM)).json()) as Json;
const pixelFigures = new MadePixelFigures(madeFiles, new Map(isJsonObject(madeInGame) ? Object.entries(madeInGame) : []));
/** Muted where a program drives the browser, as the game is. */
const sounds = soundPanel(LOOTING_HELL_SOUNDS.sounds, isAutomated(navigator));
const panels = [...lootingHellPanels(webglEngine, loadModel, GAME_VERSIONS, pixelFigures), battlefields, UI_COMPONENT_PANEL, sounds];
/** How Generate makes fighters: drawn by AI in four views and made 3D from them. Another design here makes them another way (`kitDesign(QUATERNIUS_KIT)` dresses a ready-made body). */
const fighters = drawnDesign();
const content = lootingHellContent(ruleset, themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS), problemsOfBattlefield), fighters, panels);
const workspace = new Workspace(content, new HttpContentStore(CONTENT_API, http));

try {
  await workspace.load();
  await pixelFigures.read();
  const app = new EditorApp(workspace, hashPlaces(window), {
    afterSave: new HttpAfterSave(AFTER_SAVE_API, jobs),
    // In a frame, the editor lies over the game, whose camp opened it.
    frame: window.parent === window ? null : { close: (saved) => tellGame(window, { closedEditor: { saved } }) },
    made: madeFiles,
    jobs,
    files: new HttpSourceFiles(SOURCES_API, http),
    drafts: new HttpDrafts(DRAFTS_API, http, jobs),
    grids: new HttpGrids(GRIDS_API, http, jobs),
    links: [{ label: "Balance", href: "balance.html" }, { label: "Concept art", href: "gallery.html" }],
    sections: new BrowserOpenSections(window.localStorage),
    viewer: stageViewer(webglEngine, loadModel, GAME_VERSIONS[0]),
    pictures: fighterPictures(new FigurePictures(webglStudioCanvas, loadModel, GAME_VERSIONS[0].look)),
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
  root.textContent = `The content couldn't be read: ${messageOf(error)}`;
}
