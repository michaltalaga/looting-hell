import { asArray, isJsonObject } from "../../editor/json.ts";
import type { ModelViewMaker, ShownModel } from "../../editor/modelView.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import type { Figure, ModelLoader } from "../../stage/figure.ts";
import { StageView } from "../../stage/stageView.ts";
import type { EngineFactory } from "../../stage/stageView.ts";
import { VersionSwitch } from "../../stage/versions.ts";
import type { Version, Versions } from "../../stage/versions.ts";
import { CAMP_MODELS } from "../campModels.ts";
import { INJURIES_ID } from "../injuries.ts";
import { MODELS } from "../models.ts";
import { FIGHTER_GRID } from "../fighters/fighterGrid.ts";
import { VILLAGERS_ID } from "../villagers.ts";
import { LINEUP_SECTION } from "../warbandTabs.ts";
import { madeFigure, partFits } from "./look.ts";
import type { PixelFigures } from "./pixelFigures.ts";
import { bandScene, bodyScene, campScene, fighterScene, figureScene, injuryScene, modelScene, partScene, propScene, villagerScene } from "./scenes.ts";
import type { Describe, Scene } from "./scenes.ts";

/** How long the panel waits after an edit before it shows the change, so typing doesn't reload models at every key. */
const SETTLE_MS = 150;

/**
 * Looting Hell's 3D panels, each beside its record: a model or a figure dressed from the wardrobe, big,
 * since it is what its page is for; what a lasting injury leaves on fighters; the fighter type of a warband being looked at, with what it has on, to be changed
 * there too, and in a section of its own the whole band; a villager of its camp, changed the same way; a thing in hand, a prop, a thing in camp, a body. Each draws its record as it is
 * being edited, at full quality, or in pixel art while that is chosen over it and there is such a version.
 */
export function lootingHellPanels(makeEngine: EngineFactory, load: ModelLoader, versions: Versions, pixels: PixelFigures): readonly RecordPanel[] {
  const panel = (collection: string, describe: Describe, shown: Pick<RecordPanel, "section" | "large" | "edits"> = {}): RecordPanel => ({ collection, ...shown, mount: (host, view) => mountStage(host, view, describe, new StageView(host, makeEngine, load), versions, pixels) });
  return [
    panel("figures", figureScene, { large: true }),
    panel(MODELS.id, modelScene),
    panel(INJURIES_ID, injuryScene, { large: true }),
    panel("warbands", fighterScene, { large: true, edits: { list: "recruits", group: "figure" } }),
    panel("warbands", bandScene, { section: LINEUP_SECTION }),
    panel(VILLAGERS_ID, villagerScene, { large: true, edits: { group: "figure" } }),
    panel("parts", partScene, { large: true }),
    panel("props", propScene),
    panel(CAMP_MODELS.id, campScene),
    panel("bodies", bodyScene),
  ];
}

/** The editor's big 3D view of one made model, such as a fighter (holding its look's parts), on the game's stage, in this version: a figure shown again isn't read again. */
export function stageViewer(makeEngine: EngineFactory, load: ModelLoader, version: Version): ModelViewMaker {
  return (host, record) => {
    const stage = new StageView(host, makeEngine, load);
    let shown: string | null = null;
    return {
      show(model) {
        const figures = model ? [figureOfCell(model, record)] : [];
        const next = JSON.stringify(figures);
        if (next === shown) return;
        shown = next;
        void stage.show(figures, version);
      },
      dispose: () => stage.dispose(),
    };
  };
}

/** A made model as the big view shows it: a fighter with what its fighter type's look holds, wears and carries; any other model as it is. */
function figureOfCell(model: ShownModel, record: PanelView): Figure {
  if (model.cell?.grid !== FIGHTER_GRID) return { model: model.url };
  const content = record.content();
  const { row, column } = model.cell;
  const warband = content.get("warbands")?.find((candidate) => candidate["id"] === row);
  const recruit = asArray(warband?.["recruits"]).filter(isJsonObject).find((candidate) => candidate["id"] === column);
  return madeFigure(recruit?.["look"], model.url, undefined, (collection, id) => record.madeFileUrl(collection, id), partFits(content));
}

/** Keeps a stage showing its record's scene in the version chosen over it, until stopped. What is chosen of the thing shown lies over it, and a click on a part of the thing opens the choices for that. */
function mountStage(host: HTMLElement, view: PanelView, describe: Describe, stage: StageView, versions: Versions, pixels: PixelFigures): () => void {
  const document = host.ownerDocument;
  const picker = new VersionSwitch(document, versions, () => draw());
  const tag = Object.assign(document.createElement("span"), { className: "version-tag", textContent: "Not in full quality yet" });
  const top = Object.assign(document.createElement("div"), { className: "version-bar" });
  top.append(tag, picker.element);
  const notes = document.createElement("ul");
  notes.className = "panel-notes";
  notes.setAttribute("data-testid", "panel-notes");
  host.append(top, notes);
  const { chosen } = view;
  if (chosen) {
    stage.layList(chosen.element);
    stage.listenForParts({ over: (part) => chosen.point(part), clicked: (part) => chosen.open(part) });
  }
  let shown = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const draw = () => {
    const record = view.content().get(view.collection)?.find((candidate) => candidate["id"] === view.recordId);
    const scene: Scene = record ? describe(record, view, pixels) : { figures: [], notes: [] };
    picker.offer((version) => !version.drawn || scene.drawn !== undefined);
    const { current } = picker;
    const asAsked = current.drawn ? scene.drawn?.() : current.pixelArt ? scene.pixelArt?.() : undefined;
    // What was never made in pixel art, or never drawn, is shown at its best.
    const seenIn = asAsked ? current : versions[0];
    const { figures, notes: said } = asAsked ?? scene;
    picker.element.hidden = !scene.pixelArt;
    tag.hidden = scene.simple !== true || asAsked !== undefined;
    stage.sayWork(asAsked?.making ?? "");
    notes.replaceChildren(...said.map((note) => Object.assign(document.createElement("li"), { textContent: note })));
    const next = JSON.stringify([figures, seenIn.id]);
    if (next === shown) return;
    shown = next;
    void stage.show(figures, seenIn);
  };
  draw();
  const stop = view.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, SETTLE_MS);
  });
  const stopPixels = pixels.onChange(draw);
  return () => {
    clearTimeout(timer);
    stop();
    stopPixels();
    stage.dispose();
    top.remove();
    notes.remove();
  };
}
