import { grimScenery, isGrimId } from "../../../src/presentation/battle/grimScenery.ts";
import { trialFiguresFor3D, trialFiguresForPixels } from "../../../src/presentation/battle/trialFigure.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView } from "../../editor/schema.ts";
import type { Figure } from "../../stage/figure.ts";
import { dressedInPixels, figureInGame, servedFrom } from "../gameFigures.ts";
import { dressedFigure, isInWardrobe } from "../wardrobe/figure.ts";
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

/** The dressed figure that shows how big things are, and holds what is made to be held. */
const SCALE_FIGURE = "halberdier";
/** Where the pixel looks' models of what is held are. */
const PIXEL_HELD = "models/trial/dressed/pixel/held";
/** The bone of the hand a thing is shown in. */
const HAND = "socket_hand_r";

const figureRecord = (view: PanelView, id: string): JsonObject | undefined => view.content().get("figures")?.find((figure) => idOf(figure) === id);
const dressedNow = (view: PanelView, figure: JsonObject): Figure => dressedFigure(figure, (collection, id) => view.madeFileUrl(collection, id), partFits(view.content()), partHandlings(view.content()));

/** The figure for scale, its hands empty or holding one thing; none where the content has no such figure. */
function scaleFigure(view: PanelView, held: string | null = null): Figure[] {
  const record = figureRecord(view, SCALE_FIGURE);
  if (!record) return [];
  const figure = dressedNow(view, { ...record, hands: { right: held, left: null } });
  return [{ ...figure, attached: figure.attached?.map((part) => ({ ...part, inFocus: true })) }];
}

/** The same as the pixel looks draw it, its hands empty. */
function scaleFigureInPixels(): Figure[] {
  const figure = dressedInPixels(SCALE_FIGURE);
  return figure ? [{ ...figure, attached: [] }] : [];
}

/** A figure dressed from the wardrobe, as its choices stand now; its pixel-art model is made from it by hand-run scripts, so that one stands as last made. */
export const figureScene: Describe = (record, view) => {
  const inPixels = dressedInPixels(idOf(record));
  return { figures: [dressedNow(view, record)], ...(inPixels ? { pixelArt: [inPixels] } : {}), notes: [] };
};

/** A creature, in the model the game draws in ordinary 3D and the one it draws in pixel art, where that is another. */
export const creatureScene: Describe = (record) => {
  const id = idOf(record);
  const [smooth, pixel] = [trialFiguresFor3D(id), trialFiguresForPixels(id)];
  if (!smooth) return nothing("The game has no figure of it.");
  return { figures: [figureInGame(smooth)], ...(pixel && pixel.body !== smooth.body ? { pixelArt: [figureInGame(pixel)] } : {}), notes: [] };
};

/** Fighter types of a warband side by side, each named, as the dressed figure it fights as. */
function fighters(recruits: readonly JsonObject[], view: PanelView): Scene {
  const shown = recruits.flatMap((recruit) => {
    const figure = figureRecord(view, textOf(recruit["figure"]));
    return figure ? [{ figure, label: textOf(recruit["name"], idOf(recruit)) }] : [];
  });
  const inPixels = shown.map(({ figure, label }) => ({ figure: dressedInPixels(idOf(figure)), label })).flatMap(({ figure, label }) => (figure ? [{ ...figure, label }] : []));
  return {
    figures: shown.map(({ figure, label }) => ({ ...dressedNow(view, figure), label })),
    ...(inPixels.length > 0 ? { pixelArt: inPixels } : {}),
    notes: recruits.filter((recruit) => !figureRecord(view, textOf(recruit["figure"]))).map((recruit) => `${textOf(recruit["name"], idOf(recruit))}: choose a figure`),
  };
}

const recruitsOf = (warband: JsonObject): JsonObject[] => asArray(warband["recruits"]).filter(isJsonObject);

/** The fighter type whose line the user opened last, the first until then. */
export const fighterScene: Describe = (warband, view) => {
  const recruits = recruitsOf(warband);
  const opened = recruits.find((recruit) => idOf(recruit) === view.openedItem("recruits")) ?? recruits[0];
  return opened ? fighters([opened], view) : nothing("No fighter types yet.");
};

/** All of a warband's fighter types. */
export const bandScene: Describe = (warband, view) => fighters(recruitsOf(warband), view);

/** A thing in the hand of the figure for scale; on its own where there is nobody to hold it, or it isn't held. */
export const partScene: Describe = (record, view) => {
  const id = idOf(record);
  const painted = isInWardrobe(id);
  const plain = view.madeFileUrl("parts", id);
  if (!painted && !plain) return NOT_MADE;
  const holders = textOf(record["place"], "hand") === "hand" ? scaleFigure(view, id) : [];
  const figures = holders.length > 0 || !plain ? holders : [{ model: plain }];
  if (!painted) return { figures, simple: true, notes: [] };
  const fit = partFits(view.content())(id);
  const held = { model: servedFrom(`${PIXEL_HELD}/${id}.glb`), bone: HAND, ...fit, inFocus: true };
  return { figures, pixelArt: scaleFigureInPixels().map((figure) => ({ ...figure, attached: [held] })), notes: [] };
};

/** A prop beside the figure for scale: the grim one that stands in for it in ordinary 3D, where there is one; in pixel art, the plain one. */
export const propScene: Describe = (record, view) => {
  const id = idOf(record);
  const modelUrl = (collection: string, prop: string) => view.madeFileUrl(collection, prop);
  const [best, plain] = [grimScenery(modelUrl)("props", id), modelUrl("props", id)];
  if (!best) return NOT_MADE;
  const figures = [{ model: best }, ...scaleFigure(view)];
  if (isGrimId(id) || !plain) return { figures, notes: [] };
  return { figures, pixelArt: [{ model: plain }, ...scaleFigureInPixels()], simple: best === plain, notes: [] };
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
