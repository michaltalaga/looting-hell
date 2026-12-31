import { FIGURE_SETS, WHOLE_FIGURES } from "../../../src/composition/figureSets.ts";
import { grimScenery } from "../../../src/presentation/battle/grimScenery.ts";
import { injured } from "../../../src/presentation/battle/injuredFigure.ts";
import type { FigureSource } from "../../../src/presentation/battle/figureSource.ts";
import { LOOT_MODELS } from "../../../src/themes/lootingHell/camp.ts";
import { asArray, idOf, isJsonObject, objectAt, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView } from "../../editor/schema.ts";
import type { Figure } from "../../stage/figure.ts";
import { figureInGame, servedFrom } from "../gameFigures.ts";
import { isGrimOnItsOwn } from "../terrain/props.ts";
import { BODIES, bodyOf, heldInUse, holdingOnly } from "../wardrobe/bodies.ts";
import { BODY_PART, dressedFigure, isInWardrobe, pieceOf } from "../wardrobe/figure.ts";
import { figuresIn } from "../wardrobe/figures.ts";
import type { OwnedFigure } from "../wardrobe/figures.ts";
import { partHandlings } from "../wardrobe/handling.ts";
import { equippedFigure } from "../wardrobe/loadout.ts";
import { outfitOf } from "../wardrobe/outfit.ts";
import { BUILDING_MOVES } from "./buildingMoves.ts";
import { liquidsOf } from "./liquids.ts";
import { BLANK_LOOK, lookFigure, partFits } from "./look.ts";
import type { OtherModels, OwnedFigureShown } from "./otherModels/otherModels.ts";
import { figureInPixels, SCULPTED_MODELS } from "./otherModels/sculptedModels.ts";
import type { PixelFigures } from "./pixelFigures.ts";
import { sideBySide } from "./scene.ts";
import type { Describe, OtherScene, Scene } from "./scene.ts";

export type { Describe, Scene } from "./scene.ts";

/** The models besides those for ordinary 3D that dressed figures may be shown from: one more is a line here. */
const OTHER_MODELS: readonly OtherModels[] = [SCULPTED_MODELS];

const nothing = (note: string): Scene => ({ figures: [], notes: [note] });
const NOT_MADE = nothing("No model yet: generate it.");

/** The dressed figure that shows how big things are: one whose arms hang at its sides, with nothing in its hands, in either version. */
const SCALE_FIGURE = "drummer";

const figuresNow = (view: PanelView): readonly JsonObject[] => figuresIn(view.content()).map(({ figure }) => figure);
/** Who shows how big things are; any other man where that one was deleted, none where there are no men. */
const forScale = (view: PanelView): JsonObject | undefined => figuresNow(view).find((figure) => idOf(figure) === SCALE_FIGURE) ?? figuresNow(view).find((figure) => objectAt(figure, "body")["build"] === "man");

/** A creature as it was made for ordinary 3D, or else for pixel art, as newer ones are alone. */
const creatureOf = (id: string) => WHOLE_FIGURES.smooth(id) ?? WHOLE_FIGURES.pixel(id);

/** A figure as its choices stand now: dressed from the wardrobe, or the creature it is. */
function figureNow(view: PanelView, figure: JsonObject): Figure {
  const { id, whole } = bodyOf(figure);
  const creature = whole ? creatureOf(id) : null;
  if (creature) return { ...figureInGame(creature), part: BODY_PART };
  return dressedFigure(figure, (collection, own) => view.madeFileUrl(collection, own), partFits(view.content()), partHandlings(view.content()));
}

/** Dressed figures from each of the other models that the game's looks draw them from, as far as all of them have one. */
function inEveryLook(shown: readonly OwnedFigureShown[], pixels: PixelFigures): Scene["alsoAs"] {
  return Object.fromEntries(OTHER_MODELS.flatMap(({ set, sceneOf }) => {
    const scenes = shown.flatMap((each) => sceneOf(each, pixels) ?? []);
    return scenes.length === shown.length ? [[set, () => sideBySide(scenes.map((scene) => scene()))]] : [];
  }));
}

/** A dressed figure with nothing in its hands but this. */
const holding = (view: PanelView, figure: JsonObject, held: string | null): Figure => figureNow(view, holdingOnly(figure, held));

function scaleFigure(view: PanelView): Figure[] {
  const record = forScale(view);
  return record ? [{ ...holding(view, record, null), forScale: true }] : [];
}

/** The same as the pixel looks draw it. */
function scaleFigureInPixels(view: PanelView, pixels: PixelFigures): OtherScene {
  const record = forScale(view);
  if (!record) return { figures: [], notes: [] };
  const drawn = figureInPixels(record, figureNow(view, record), pixels);
  return { ...drawn, figures: drawn.figures.map((figure) => ({ ...figure, attached: [], forScale: true })) };
}

/**
 * Who shows a thing in hand: a figure that holds it, or else one that holds something used the same way. So its hands and
 * its moves fit it in pixel art too, where a figure's model has only the moves for what it holds itself.
 */
function holderOf(view: PanelView, id: string): JsonObject | undefined {
  const figures = figuresNow(view);
  const handlingOf = partHandlings(view.content());
  const way = handlingOf(id);
  return figures.find((figure) => heldInUse(figure) === id) ?? figures.find((figure) => way !== undefined && handlingOf(heldInUse(figure)) === way) ?? forScale(view);
}

/** A figure dressed from the wardrobe, as its choices stand now. */
export const figureScene: Describe = (record, view, pixels) => {
  const figure = figureNow(view, record);
  return { figures: [figure], alsoAs: inEveryLook([{ own: record, figure }], pixels), notes: [] };
};

/** A model fighters and foes are made of: every build of one to be dressed, side by side, in as little as they may have on; or a creature. */
export const modelScene: Describe = (record, view, pixels) => {
  const builds = asArray(record["bodies"]).flatMap((id) => BODIES.filter((body) => body.id === id));
  const [first] = builds;
  if (!first || first.whole) return creatureScene(first?.id ?? idOf(record));
  const shown = builds.map(({ id, label, plain }) => {
    const own = { id: `${id}-in-plain-clothes`, ...plain, body: { build: id } };
    return { own, figure: { ...figureNow(view, own), ...(builds.length > 1 ? { label } : {}) } };
  });
  return { figures: shown.map(({ figure }) => figure), alsoAs: inEveryLook(shown, pixels), notes: [] };
};

/** A creature, in the model the game draws in ordinary 3D and the one it draws in pixel art, where that is another. */
function creatureScene(id: string): Scene {
  const [first, pixel] = [creatureOf(id), WHOLE_FIGURES.pixel(id)];
  if (!first) return nothing("The game has no figure of it.");
  return { figures: [figureInGame(first)], ...(pixel && pixel.body !== first.body ? { alsoAs: { pixel: () => ({ figures: [figureInGame(pixel)], notes: [] }) } } : {}), notes: [] };
}

/** What a lasting injury leaves to be seen, on figures as the game draws them: enough of them to show each piece there is for it and each body it comes on. */
export const injuryScene: Describe = (record, view) => {
  const injury = idOf(record);
  const shown = whoShows(injury, view);
  const hurt = (figures: FigureSource) => shown.flatMap(({ figure, name }): Figure[] => {
    const drawn = figures(idOf(figure));
    return drawn ? [{ ...figureInGame(injured(drawn, [injury])), label: name }] : [];
  });
  return { figures: hurt(FIGURE_SETS.smooth), alsoAs: { pixel: () => ({ figures: hurt(FIGURE_SETS.pixel), notes: [] }) }, notes: [] };
};

/** The first figures that, one after another, each show a piece the injury leaves, such as a patch for a pig's head, or a body it comes on that none before did. */
function whoShows(injury: string, view: PanelView): readonly OwnedFigure[] {
  const seen = new Set<string>();
  return figuresIn(view.content()).filter(({ figure }) => {
    const { model: body, injuries } = outfitOf(figure, figureNow(view, figure));
    const mark = injuries.find(({ id }) => id === injury);
    const unseen = mark ? [body, pieceOf(mark.model)].filter((shown) => !seen.has(shown)) : [];
    for (const each of unseen) seen.add(each);
    return unseen.length > 0;
  });
}

/** Fighter types of a warband side by side, each named, as the figure it fights as. */
function fighters(recruits: readonly JsonObject[], view: PanelView, pixels: PixelFigures): Scene {
  const shown = recruits.map((recruit) => {
    const own = equippedFigure(recruit, view.content());
    return { own, figure: { ...figureNow(view, own), label: textOf(recruit["name"], idOf(recruit)) } };
  });
  return { figures: shown.map(({ figure }) => figure), alsoAs: inEveryLook(shown, pixels), notes: [] };
}

const recruitsOf = (warband: JsonObject): JsonObject[] => asArray(warband["recruits"]).filter(isJsonObject);

/** The fighter type the user turned to last, the first until then. */
export const fighterScene: Describe = (warband, view, pixels) => {
  const shown = view.previewedItem("recruits");
  const recruit = recruitsOf(warband).find((candidate) => idOf(candidate) === shown);
  return recruit ? fighters([recruit], view, pixels) : nothing("No fighter types yet.");
};

/** A fighter type by itself, one that isn't in its warband yet too. */
export function fighterAlone(recruit: JsonObject, view: PanelView, pixels: PixelFigures): Figure {
  const own = equippedFigure(recruit, view.content());
  const figure = figureNow(view, own);
  return figureInPixels(own, figure, pixels).figures[0] ?? figure;
}

/** Somebody who lives in the camp, as they stand there. */
export const villagerScene: Describe = (villager, view, pixels) => figureScene(objectAt(villager, "figure"), view, pixels);

/** All of a warband's fighter types. */
export const bandScene: Describe = (warband, view, pixels) => fighters(recruitsOf(warband), view, pixels);

/** A thing in the hand of a figure that uses it so; on its own where there is nobody to hold it, or it isn't held. */
export const partScene: Describe = (record, view, pixels) => {
  const id = idOf(record);
  const painted = isInWardrobe(id);
  const plain = view.madeFileUrl("parts", id);
  if (!painted && !plain) return NOT_MADE;
  const holder = textOf(record["place"], "hand") === "hand" ? holderOf(view, id) : undefined;
  if (!holder) return { figures: plain ? [{ model: plain }] : [], ...(painted ? {} : { simple: true }), notes: [] };
  const figure = lookedAt(holding(view, holder, id));
  if (!painted) return { figures: [figure], simple: true, notes: [] };
  return { figures: [figure], alsoAs: { pixel: () => figureInPixels(holder, figure, pixels) }, notes: [] };
};

/** A figure shown for what it holds. */
const lookedAt = (figure: Figure): Figure => ({ ...figure, attached: figure.attached?.map((part) => ({ ...part, inFocus: true })) });

/** What the battle's moods call the two makes of a prop in the pixel looks: the grim one that a mission shows, and the plain one. */
const GRIM_IN_PIXELS = "Grimdark";
const PLAIN_IN_PIXELS = "Bright";

/** What the storeys of a house to go into are called, by their level. */
const STOREY_LABELS: Readonly<Record<number, string>> = { 1: "Upper floor", [-1]: "Cellar" };

/** The other props that a house to go into is put together from, each with its name there; none for any other prop. */
function partsOfHouse(prop: JsonObject): readonly { readonly id: string; readonly label: string }[] {
  const house = objectAt(prop, "house");
  const storeys = asArray(house["storeys"]).filter(isJsonObject).map((storey) => ({ id: textOf(storey["prop"]), label: STOREY_LABELS[Number(storey["level"])] ?? "Another floor" }));
  return [...storeys, { id: textOf(house["top"]), label: "Roof" }, { id: textOf(house["door"]), label: "Door" }].filter(({ id }) => id !== "");
}

/**
 * A prop beside the figure for scale, a house to go into in its parts: the grim one that stands in for it in ordinary 3D, where there is one. In pixel
 * art, its own model, and both where the battle has the one in its grim mood and the other in its bright one.
 */
export const propScene: Describe = (record, view, pixels) => {
  const id = idOf(record);
  const scenery = textOf(record["kind"]);
  const modelUrl = (collection: string, prop: string) => view.madeFileUrl(collection, prop);
  const [best, plain] = [grimScenery(modelUrl)("props", id), modelUrl("props", id)];
  if (!best) return NOT_MADE;
  const surfaces = liquidsOf(record);
  const parts = partsOfHouse(record).flatMap(({ id: part, label }) => {
    const model = modelUrl("props", part);
    return model ? [{ model, scenery, label }] : [];
  });
  const drawn = [{ model: best, scenery, surfaces, ...(parts.length > 0 ? { label: "Ground floor" } : {}) }, ...parts];
  const inPixels = () => {
    if (isGrimOnItsOwn(record) || !plain || best === plain) return drawn;
    const own = { model: plain, scenery, surfaces };
    return record["grimInPixels"] === true ? [{ ...drawn[0], label: GRIM_IN_PIXELS }, { ...own, label: PLAIN_IN_PIXELS }] : [own];
  };
  return { figures: [...drawn, ...scaleFigure(view)], alsoAs: { pixel: () => sideBySide([{ figures: inPixels(), notes: [] }, scaleFigureInPixels(view, pixels)]) }, notes: [] };
};

/** A piece of loot as the prop it lies about as in a battle, or else as it is brought home. */
export const lootScene: Describe = (record, view, pixels) => {
  const prop = textOf(objectAt(record, "carried")["prop"]);
  const shown = view.content().get("props")?.find((candidate) => idOf(candidate) === prop);
  if (shown) return propScene(shown, view, pixels);
  const model = LOOT_MODELS[idOf(record)];
  return model ? campScene({ models: [{ model }] }, view, pixels) : nothing("Choose what it looks like.");
};

/** What is on a building's plot before anything is built there (`pipeline/camp/shapes.py`). */
const EMPTY_PLOT = "empty-plot";
/** The kind of scenery that pixel art draws all of the camp as (`pixelDress.ts`). */
const CAMP_SCENERY = "building";

/** A thing in camp beside the figure for scale: a building at each of its levels, side by side, each going up from the one before it. */
export const campScene: Describe = (record, view, pixels) => {
  const modelOf = (model: string) => servedFrom(`models/camp/${model}.glb`);
  const names = asArray(record["models"]).filter(isJsonObject).map(({ model, label }) => ({ model: textOf(model), label: textOf(label) || undefined }));
  const isBuilding = record["kind"] === "building";
  const models = names.map(({ model, label }, index): Figure => ({ model: modelOf(model), label, ...(isBuilding ? { worked: BUILDING_MOVES, before: modelOf(names[index - 1]?.model ?? EMPTY_PLOT) } : {}) }));
  const inPixels = models.map((model): Figure => ({ ...model, scenery: CAMP_SCENERY }));
  return { figures: [...models, ...scaleFigure(view)], alsoAs: { pixel: () => sideBySide([{ figures: inPixels, notes: [] }, scaleFigureInPixels(view, pixels)]) }, notes: [] };
};

/** A body of the first fighters, in plain clothes. */
export const bodyScene: Describe = (record, view) => {
  const figure = lookFigure({ ...BLANK_LOOK, body: idOf(record) }, textOf(record["name"]), (collection, id) => view.madeFileUrl(collection, id));
  return "missing" in figure ? NOT_MADE : { figures: [{ ...figure, label: undefined }], notes: [] };
};
