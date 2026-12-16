import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView, RecordPanel } from "../../editor/schema.ts";
import type { Figure, ModelLoader } from "../../stage/figure.ts";
import { StageView } from "../../stage/stageView.ts";
import type { EngineFactory } from "../../stage/stageView.ts";
import { BLANK_LOOK, lookFigure } from "./look.ts";
import type { ModelUrl } from "./look.ts";

/** How long the panel waits after an edit before it shows the change, so typing doesn't reload models at every key. */
const SETTLE_MS = 150;

/** What a panel shows for its record: the figures, and notes on what can't be shown yet. */
interface Scene {
  readonly figures: readonly Figure[];
  readonly notes: readonly string[];
}

type Describe = (record: JsonObject, modelUrl: ModelUrl) => Scene;

/** Each fighter type of a warband standing side by side, as its look makes it. */
const lineup: Describe = (warband, modelUrl) => {
  const figures: Figure[] = [];
  const notes: string[] = [];
  for (const recruit of asArray(warband["recruits"]).filter(isJsonObject)) {
    const figure = lookFigure(recruit["look"], textOf(recruit["name"], textOf(recruit["id"])), modelUrl);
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

/** A part on its own. */
const part: Describe = (record, modelUrl) => {
  const model = modelUrl("parts", textOf(record["id"]));
  return model ? { figures: [{ model }], notes: [] } : { figures: [], notes: ["No model yet: generate it."] };
};

/** The body that stands beside a prop to show its size. */
const SCALE_BODY = "man";

/** A prop, with a man beside it for scale once his body is made. */
const prop: Describe = (record, modelUrl) => {
  const model = modelUrl("props", textOf(record["id"]));
  if (!model) return { figures: [], notes: ["No model yet: generate it."] };
  const man = lookFigure({ ...BLANK_LOOK, body: SCALE_BODY }, "", modelUrl);
  return { figures: "missing" in man ? [{ model }] : [{ model }, { ...man, label: undefined }], notes: [] };
};

/**
 * Looting Hell's 3D panels: a warband's fighter types side by side, a body, a part, a prop. Each draws
 * its record as it is being edited, with the models made so far.
 */
export function lootingHellPanels(makeEngine: EngineFactory, load: ModelLoader): readonly RecordPanel[] {
  const panel = (collection: string, describe: Describe): RecordPanel => ({ collection, mount: (host, view) => mountStage(host, view, describe, makeEngine, load) });
  return [panel("warbands", lineup), panel("bodies", body), panel("parts", part), panel("props", prop)];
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
    const scene = record ? describe(record, (collection, id) => view.madeFileUrl(collection, id)) : { figures: [], notes: [] };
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
