import { asArray, isJsonObject } from "../../editor/json.ts";
import type { ModelViewMaker, ShownModel } from "../../editor/modelView.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import type { Figure, ModelLoader } from "../../stage/figure.ts";
import { StageView } from "../../stage/stageView.ts";
import type { EngineFactory } from "../../stage/stageView.ts";
import { versionSwitch } from "../../stage/versions.ts";
import type { Version, VersionChoice } from "../../stage/versions.ts";
import { CAMP_MODELS } from "../campModels.ts";
import { CREATURES } from "../creatures.ts";
import { FIGHTER_GRID } from "../fighters/fighterGrid.ts";
import { LINEUP_SECTION } from "../warbandTabs.ts";
import { madeFigure, partFits } from "./look.ts";
import { bandScene, bodyScene, campScene, creatureScene, fighterScene, figureScene, partScene, propScene } from "./scenes.ts";
import type { Describe, Scene } from "./scenes.ts";

/** How long the panel waits after an edit before it shows the change, so typing doesn't reload models at every key. */
const SETTLE_MS = 150;

/**
 * Looting Hell's 3D panels, each beside its record: a figure dressed from the wardrobe, big, since it is
 * what its page is for; the fighter type of a warband being looked at, and in a section of its own the
 * whole band; a creature, a thing in hand, a prop, a thing in camp, a body. Each draws its record as it is
 * being edited, at full quality, or in pixel art while that is chosen and there is such a version.
 */
export function lootingHellPanels(makeEngine: EngineFactory, load: ModelLoader, version: VersionChoice): readonly RecordPanel[] {
  const panel = (collection: string, describe: Describe, shown: Pick<RecordPanel, "section" | "large"> = {}): RecordPanel => ({ collection, ...shown, mount: (host, view) => mountStage(host, view, describe, new StageView(host, makeEngine, load), version) });
  return [
    panel("figures", figureScene, { large: true }),
    panel(CREATURES.id, creatureScene),
    panel("warbands", fighterScene, { large: true }),
    panel("warbands", bandScene, { section: LINEUP_SECTION }),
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

/** Keeps a stage showing its record's scene in the version chosen, with the switch between them over it, until stopped. */
function mountStage(host: HTMLElement, view: PanelView, describe: Describe, stage: StageView, version: VersionChoice): () => void {
  const document = host.ownerDocument;
  const { element: versions, stop: stopSwitch } = versionSwitch(document, version);
  const tag = Object.assign(document.createElement("span"), { className: "version-tag", textContent: "Not in full quality yet" });
  const top = Object.assign(document.createElement("div"), { className: "version-bar" });
  top.append(tag, versions);
  const notes = document.createElement("ul");
  notes.className = "panel-notes";
  notes.setAttribute("data-testid", "panel-notes");
  host.append(top, notes);
  let shown = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const draw = () => {
    const record = view.content().get(view.collection)?.find((candidate) => candidate["id"] === view.recordId);
    const scene: Scene = record ? describe(record, view) : { figures: [], notes: [] };
    const pixelArt = version.current.pixelArt ? scene.pixelArt : undefined;
    // What was never made in pixel art is shown at its best.
    const seenIn = pixelArt ? version.current : version.versions[0];
    const figures = pixelArt ?? scene.figures;
    versions.hidden = !scene.pixelArt;
    tag.hidden = scene.simple !== true || pixelArt !== undefined;
    notes.replaceChildren(...scene.notes.map((note) => Object.assign(document.createElement("li"), { textContent: note })));
    const next = JSON.stringify([figures, seenIn.id]);
    if (next === shown) return;
    shown = next;
    void stage.show(figures, seenIn);
  };
  draw();
  const stopVersion = version.onChange(draw);
  const stop = view.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, SETTLE_MS);
  });
  return () => {
    clearTimeout(timer);
    stop();
    stopVersion();
    stopSwitch();
    stage.dispose();
    top.remove();
    notes.remove();
  };
}
