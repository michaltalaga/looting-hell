import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ModelViewMaker, ShownModel } from "../../editor/modelView.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import type { Figure, ModelLoader } from "../../stage/figure.ts";
import { StageView } from "../../stage/stageView.ts";
import type { EngineFactory } from "../../stage/stageView.ts";
import { BLANK_LOOK, lookFigure, madeFigure, partFits } from "./look.ts";
import type { ModelUrl } from "./look.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { FIGHTER_GRID } from "../fighters/fighterGrid.ts";
import { dressedFigure } from "../wardrobe/figure.ts";

/** How long the panel waits after an edit before it shows the change, so typing doesn't reload models at every key. */
const SETTLE_MS = 150;

/** What a panel shows for its record: the figures, and notes on what can't be shown yet. */
interface Scene {
  readonly figures: readonly Figure[];
  readonly notes: readonly string[];
}

/** Where the 3D model a grid made for a cell is read, or null while none is made. */
type CellModelUrl = (gridId: string, rowId: string, columnId: string) => string | null;

type Describe = (record: JsonObject, modelUrl: ModelUrl, content: ContentSnapshot, cellModel: CellModelUrl) => Scene;

/** The section the whole band stands in on its warband's page, folded away until opened. */
export const LINEUP_SECTION = "Whole band in 3D";

/** Each fighter type of a warband standing side by side: the fighter made for it, or, until one is, as its look makes it. */
const lineup: Describe = (warband, modelUrl, content, cellModel) => {
  const figures: Figure[] = [];
  const notes: string[] = [];
  for (const recruit of asArray(warband["recruits"]).filter(isJsonObject)) {
    const name = textOf(recruit["name"], textOf(recruit["id"]));
    const made = cellModel(FIGHTER_GRID, textOf(warband["id"]), textOf(recruit["id"]));
    if (made) {
      figures.push(madeFigure(recruit["look"], made, name, modelUrl, partFits(content)));
      continue;
    }
    const figure = lookFigure(recruit["look"], name, modelUrl, partFits(content));
    if ("missing" in figure) notes.push(figure.missing);
    else figures.push(figure);
  }
  return { figures, notes };
};

/** A body in plain clothes. */
const body: Describe = (record, modelUrl) => {
  const figure = lookFigure({ ...BLANK_LOOK, body: textOf(record["id"]) }, textOf(record["name"]), modelUrl);
  return "missing" in figure ? { figures: [], notes: ["No model yet: generate it."] } : { figures: [{ ...figure, label: undefined }], notes: [] };
};

/** The body that holds a part, and stands beside a prop, to show how it fits and how big it is. */
const SCALE_BODY = "man";

/** The slot of a look a part of each place goes in. */
const SLOT_OF_PLACE: Readonly<Record<string, string>> = { hand: "rightHand", hat: "hat", head: "head", back: "back" };

/** A part held, worn or carried by a man, as it fits there; on its own until his body is made. */
const part: Describe = (record, modelUrl, content) => {
  const id = textOf(record["id"]);
  const model = modelUrl("parts", id);
  if (!model) return { figures: [], notes: ["No model yet: generate it."] };
  const slot = SLOT_OF_PLACE[textOf(record["place"])] ?? "rightHand";
  const man = lookFigure({ ...BLANK_LOOK, body: SCALE_BODY, [slot]: id }, "", modelUrl, partFits(content));
  return { figures: ["missing" in man ? { model } : { ...man, label: undefined }], notes: [] };
};

/** A prop, with a man beside it for scale once his body is made. */
const prop: Describe = (record, modelUrl) => {
  const model = modelUrl("props", textOf(record["id"]));
  if (!model) return { figures: [], notes: ["No model yet: generate it."] };
  const man = lookFigure({ ...BLANK_LOOK, body: SCALE_BODY }, "", modelUrl);
  return { figures: "missing" in man ? [{ model }] : [{ model }, { ...man, label: undefined }], notes: [] };
};

/** A figure dressed from the wardrobe, as its choices stand now. */
const dressed: Describe = (record, modelUrl, content) => ({ figures: [dressedFigure(record, modelUrl, partFits(content))], notes: [] });

/**
 * Looting Hell's 3D panels: a figure dressed from the wardrobe, big, since it is what its page is for; a warband's fighter types side by side (in a section of its own, since its
 * page shows each fighter big), a body, a part, a prop. Each draws
 * its record as it is being edited, with the models made so far.
 */
export function lootingHellPanels(makeEngine: EngineFactory, load: ModelLoader): readonly RecordPanel[] {
  const panel = (collection: string, describe: Describe, shown: Pick<RecordPanel, "section" | "large"> = {}): RecordPanel => ({ collection, ...shown, mount: (host, view) => mountStage(host, view, describe, makeEngine, load) });
  return [panel("figures", dressed, { large: true }), panel("warbands", lineup, { section: LINEUP_SECTION }), panel("bodies", body), panel("parts", part), panel("props", prop)];
}

/** The editor's big 3D view of one made model, such as a fighter (holding its look's parts), on the game's stage: a figure shown again isn't read again. */
export function stageViewer(makeEngine: EngineFactory, load: ModelLoader): ModelViewMaker {
  return (host, record) => {
    const stage = new StageView(host, makeEngine, load);
    let shown: string | null = null;
    return {
      show(model) {
        const figures = model ? [figureOfCell(model, record)] : [];
        const next = JSON.stringify(figures);
        if (next === shown) return;
        shown = next;
        void stage.show(figures);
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

function mountStage(host: HTMLElement, view: PanelView, describe: Describe, makeEngine: EngineFactory, load: ModelLoader): () => void {
  const stage = new StageView(host, makeEngine, load);
  const notes = host.ownerDocument.createElement("ul");
  notes.className = "panel-notes";
  notes.setAttribute("data-testid", "panel-notes");
  host.append(notes);
  let shown = "";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const draw = () => {
    const record = view.content().get(view.collection)?.find((candidate) => candidate["id"] === view.recordId);
    const scene = record ? describe(record, (collection, id) => view.madeFileUrl(collection, id), view.content(), (grid, row, column) => view.cellModelUrl(grid, row, column)) : { figures: [], notes: [] };
    notes.replaceChildren(...scene.notes.map((note) => Object.assign(host.ownerDocument.createElement("li"), { textContent: note })));
    const next = JSON.stringify(scene.figures);
    if (next === shown) return;
    shown = next;
    void stage.show(scene.figures);
  };
  draw();
  const stop = view.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(draw, SETTLE_MS);
  });
  return () => {
    clearTimeout(timer);
    stop();
    stage.dispose();
    notes.remove();
  };
}
