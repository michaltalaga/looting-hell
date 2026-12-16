import { EffectRegistry } from "../src/rules/effects/effectRegistry.ts";
import { STANDARD_EFFECT_HANDLERS } from "../src/rules/effects/handlers.ts";
import { standardRuleset } from "../src/rules/standard/standardRuleset.ts";
import { LOOTING_HELL } from "../src/themes/lootingHell/lootingHellTheme.ts";
import { CONTENT_API } from "./editor/api.ts";
import { HttpContentStore } from "./editor/infrastructure/httpContentStore.ts";
import { EditorApp, placeFromHash } from "./editor/view/editorApp.ts";
import { hashPlaces } from "./editor/view/hashPlaces.ts";
import { Workspace } from "./editor/workspace.ts";
import { lootingHellContent } from "./lootingHell/content.ts";
import { themeCheck } from "./lootingHell/themeCheck.ts";
import "./admin.css";

/** The editor's composition root: the game's ruleset and checks, and the content files behind the local server. */
const root = document.getElementById("app");
if (!root) throw new Error("The page has no #app element");

const ruleset = standardRuleset();
const content = lootingHellContent(ruleset.stats, themeCheck(LOOTING_HELL, ruleset, new EffectRegistry(STANDARD_EFFECT_HANDLERS)));
const workspace = new Workspace(content, new HttpContentStore(CONTENT_API, (url, init) => fetch(url, init)));

try {
  await workspace.load();
  const app = new EditorApp(workspace, hashPlaces(window));
  app.mount(root);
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
