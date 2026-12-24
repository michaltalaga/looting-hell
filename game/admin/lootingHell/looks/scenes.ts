import { grimScenery, isGrimId } from "../../../src/presentation/battle/grimScenery.ts";
import { trialFiguresFor3D, trialFiguresForPixels } from "../../../src/presentation/battle/trialFigure.ts";
import { asArray, idOf, isJsonObject, objectAt, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView } from "../../editor/schema.ts";
import type { Figure } from "../../stage/figure.ts";
import { dressedInPixels, figureInGame, servedFrom } from "../gameFigures.ts";
import { BODIES, heldInUse, holdingOnly } from "../wardrobe/bodies.ts";
import { dressedFigure, isInWardrobe } from "../wardrobe/figure.ts";
import { figuresIn } from "../wardrobe/figures.ts";
import { partHandlings } from "../wardrobe/handling.ts";
import { BLANK_LOOK, lookFigure, partFits } from "./look.ts";

/** What a 3D view shows for its record. */
export interface Scene {
  /** At the best quality there is. */
  readonly figures: readonly Figure[];
  /** As the game's pixel looks draw it, where it has models for them. */
  readonly pixelArt?: readonly Figure[];
  /** Whether nothing better was made yet than the simple models drawn for pixel art. */
  readonly simple?: boolean;
  /** What can't be shown yet, and why. */
  readonly notes: readonly string[];
}

/** What to show for a record as it stands now, with the models made so far. */
export type Describe = (record: JsonObject, view: PanelView) => Scene;

const nothing = (note: string): Scene => ({ figures: [], notes: [note] });
const NOT_MADE = nothing("No model yet: generate it.");

/** The dressed figure that shows how big things are: one whose arms hang at its sides, with nothing in its hands, in either version. */
const SCALE_FIGURE = "drummer";
/** Where the pixel looks' models of what is held are. */
const PIXEL_HELD = "models/trial/dressed/pixel/held";

const figuresNow = (view: PanelView): readonly JsonObject[] => figuresIn(view.content()).map(({ figure }) => figure);
const figureRecord = (view: PanelView, id: string): JsonObject | undefined => figuresNow(view).find((figure) => idOf(figure) === id);
const dressedNow = (view: PanelView, figure: JsonObject): Figure => dressedFigure(figure, (collection, id) => view.madeFileUrl(collection, id), partFits(view.content()), partHandlings(view.content()));

/** A dressed figure with nothing in its hands but this. */
const holding = (view: PanelView, figure: JsonObject, held: string | null): Figure => dressedNow(view, holdingOnly(figure, held));

/** The figure for scale; none where the content has no such figure. */
function scaleFigure(view: PanelView): Figure[] {
  const record = figureRecord(view, SCALE_FIGURE);
  return record ? [{ ...holding(view, record, null), forScale: true }] : [];
}

/** The same as the pixel looks draw it. */
function scaleFigureInPixels(): Figure[] {
  const figure = dressedInPixels(SCALE_FIGURE);
  return figure ? [{ ...figure, attached: [], forScale: true }] : [];
}

/**
 * Who shows a thing in hand: a figure that holds it, or else one that holds something used the same way. So its hands and
 * its moves fit it in pixel art too, where a figure's model has only the moves for what it holds itself.
 */
function holderOf(view: PanelView, id: string): JsonObject | undefined {
  const figures = figuresNow(view);
  const handlingOf = partHandlings(view.content());
  const way = handlingOf(id);
  return figures.find((figure) => heldInUse(figure) === id) ?? figures.find((figure) => way !== undefined && handlingOf(heldInUse(figure)) === way) ?? figureRecord(view, SCALE_FIGURE);
}

/** A figure dressed from the wardrobe, as its choices stand now; its pixel-art model is made from it by hand-run scripts, so that one stands as last made. */
export const figureScene: Describe = (record, view) => {
  const figure = dressedNow(view, record);
  const inPixels = dressedInPixels(idOf(record), figure.moves);
  return { figures: [figure], ...(inPixels ? { pixelArt: [inPixels] } : {}), notes: [] };
};

/** A model fighters and foes are made of: every build of one to be dressed, side by side, in as little as they may have on; or a creature. */
export const modelScene: Describe = (record, view) => {
  const builds = asArray(record["bodies"]).flatMap((id) => BODIES.filter((body) => body.id === id));
  if (builds.length === 0) return creatureScene(record);
  const figures = builds.map(({ id, label, plain }) => ({ ...dressedNow(view, { ...plain, body: { build: id } }), ...(builds.length > 1 ? { label } : {}) }));
  return { figures, notes: [] };
};

/** A creature, in the model the game draws in ordinary 3D and the one it draws in pixel art, where that is another. */
function creatureScene(record: JsonObject): Scene {
  const id = idOf(record);
  const [smooth, pixel] = [trialFiguresFor3D(id), trialFiguresForPixels(id)];
  if (!smooth) return nothing("The game has no figure of it.");
  return { figures: [figureInGame(smooth)], ...(pixel && pixel.body !== smooth.body ? { pixelArt: [figureInGame(pixel)] } : {}), notes: [] };
}

/** Fighter types of a warband side by side, each named, as the dressed figure it fights as. */
function fighters(recruits: readonly JsonObject[], view: PanelView): Scene {
  const shown = recruits.map((recruit) => {
    const own = objectAt(recruit, "figure");
    return { id: idOf(own), figure: { ...dressedNow(view, own), label: textOf(recruit["name"], idOf(recruit)) } };
  });
  const inPixels = shown.flatMap(({ id, figure }) => {
    const pixelArt = dressedInPixels(id, figure.moves);
    return pixelArt ? [{ ...pixelArt, label: figure.label }] : [];
  });
  return {
    figures: shown.map(({ figure }) => figure),
    ...(inPixels.length > 0 ? { pixelArt: inPixels } : {}),
    notes: [],
  };
}

const recruitsOf = (warband: JsonObject): JsonObject[] => asArray(warband["recruits"]).filter(isJsonObject);

/** The fighter type the user turned to last, the first until then. */
export const fighterScene: Describe = (warband, view) => {
  const shown = view.previewedItem("recruits");
  const recruit = recruitsOf(warband).find((candidate) => idOf(candidate) === shown);
  return recruit ? fighters([recruit], view) : nothing("No fighter types yet.");
};

/** All of a warband's fighter types. */
export const bandScene: Describe = (warband, view) => fighters(recruitsOf(warband), view);

/** A thing in the hand of a figure that uses it so; on its own where there is nobody to hold it, or it isn't held. */
export const partScene: Describe = (record, view) => {
  const id = idOf(record);
  const painted = isInWardrobe(id);
  const plain = view.madeFileUrl("parts", id);
  if (!painted && !plain) return NOT_MADE;
  const holder = textOf(record["place"], "hand") === "hand" ? holderOf(view, id) : undefined;
  if (!holder) return { figures: plain ? [{ model: plain }] : [], ...(painted ? {} : { simple: true }), notes: [] };
  const figure = lookedAt(holding(view, holder, id));
  if (!painted) return { figures: [figure], simple: true, notes: [] };
  const inPixels = dressedInPixels(idOf(holder), figure.moves);
  const attached = figure.attached?.map((held) => ({ ...held, model: servedFrom(`${PIXEL_HELD}/${id}.glb`) }));
  return { figures: [figure], ...(inPixels ? { pixelArt: [{ ...inPixels, attached }] } : {}), notes: [] };
};

/** A figure shown for what it holds. */
const lookedAt = (figure: Figure): Figure => ({ ...figure, attached: figure.attached?.map((part) => ({ ...part, inFocus: true })) });

/** What the battle's moods call the two makes of a prop in the pixel looks: the grim one that a mission shows, and the plain one. */
const GRIM_IN_PIXELS = "Grimdark";
const PLAIN_IN_PIXELS = "Bright";

/**
 * A prop beside the figure for scale: the grim one that stands in for it in ordinary 3D, where there is one. In pixel
 * art, both, as the battle has the one in its grim mood and the other in its bright one.
 */
export const propScene: Describe = (record, view) => {
  const id = idOf(record);
  const scenery = textOf(record["kind"]);
  const modelUrl = (collection: string, prop: string) => view.madeFileUrl(collection, prop);
  const [best, plain] = [grimScenery(modelUrl)("props", id), modelUrl("props", id)];
  if (!best) return NOT_MADE;
  const drawn = [{ model: best, scenery }];
  const pixelArt = isGrimId(id) || !plain || best === plain ? drawn : [{ ...drawn[0], label: GRIM_IN_PIXELS }, { model: plain, scenery, label: PLAIN_IN_PIXELS }];
  return { figures: [...drawn, ...scaleFigure(view)], pixelArt: [...pixelArt, ...scaleFigureInPixels()], simple: best === plain && !isGrimId(id), notes: [] };
};

/** A thing in camp beside the figure for scale: a building at each of its levels, side by side. */
export const campScene: Describe = (record, view) => {
  const models = asArray(record["models"]).filter(isJsonObject).map(({ model, label }): Figure => ({ model: servedFrom(`models/camp/${textOf(model)}.glb`), label: textOf(label) || undefined }));
  return { figures: [...models, ...scaleFigure(view)], notes: [] };
};

/** A body of the first fighters, in plain clothes. */
export const bodyScene: Describe = (record, view) => {
  const figure = lookFigure({ ...BLANK_LOOK, body: idOf(record) }, textOf(record["name"]), (collection, id) => view.madeFileUrl(collection, id));
  return "missing" in figure ? NOT_MADE : { figures: [{ ...figure, label: undefined }], notes: [] };
};
