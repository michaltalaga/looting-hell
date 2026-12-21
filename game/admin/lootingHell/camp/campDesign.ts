import { FIRE_PIECE, GROUND_PIECE, layoutOf } from "../../../src/presentation/camp/campPlan.ts";
import type { CampPlanner } from "../../../src/presentation/camp/campPlan.ts";
import type { FactoryGrid, GridItem } from "../../editor/grids.ts";
import { slug } from "../../editor/ids.ts";
import { asArray, idOf, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { artOf } from "../art/warbandArt.ts";
import { recordOf } from "../fighters/fighterDesign.ts";
import type { CampPiece } from "./campStep.ts";

/** A building a warband's camp has, as the game's rules name it. */
export interface CampBuilding {
  readonly id: string;
  readonly name: string;
  readonly kindName: string;
}

/** The buildings of a warband's camp, by the warband's id: each warband may have a camp of its own. */
export type CampBuildings = (warbandId: string) => readonly CampBuilding[];

/** The column of a camp's ground, beside one per building: the game reads its piece by the same name. */
export const GROUND_COLUMN = GROUND_PIECE;
/** The column of a camp's fire: the game reads its piece by the same name. */
export const FIRE_COLUMN = FIRE_PIECE;
/** Where a warband's record lists the things lying about its camp, by name, each painted on its own. */
export const CLUTTER_KEY = "campClutter";
/** A thing of clutter's column starts so, so it never shares an id with a building. */
const CLUTTER_PREFIX = "clutter-";

const WARBANDS = "warbands";

/**
 * A way of making each warband's camp, which Generate uses, such as painting it or making it in 3D. The
 * composition root picks which ways the editor offers; each is a grid of its own, shown on every
 * warband's page. It says what each piece is made from; steps on the local server, found by its recipe,
 * make it. Whatever it reads goes into what the piece is made from, so a change to any of it shows the
 * piece out of date.
 */
export interface CampDesign {
  /** The grid's id, which names the folder its pieces go in. */
  readonly grid: string;
  /** Its name on a warband's page, and on its own page of every warband's camp. */
  readonly label: string;
  readonly gridLabel: string;
  /** Names this way of making camps and its version, as in `painted/5`: pieces made by another show out of date. */
  readonly recipe: string;
  /** Whether it makes the camp's ground, fire and clutter besides its buildings. */
  readonly makesScenery: boolean;
  /** Whether each building it makes is a 3D model. */
  readonly models: boolean;
}

/** The camp painted: its bare ground, and its fire, each building and each thing of clutter cut out, which the game stands on the ground. */
export const PAINTED_CAMP: CampDesign = { grid: "camp-painted", label: "Painted camp", gridLabel: "Painted camps", recipe: "painted/8", makesScenery: true, models: false };

/** The camp in 3D: each building painted, then made a 3D model from its picture. */
export const MODELLED_CAMP: CampDesign = { grid: "camp-3d", label: "3D camp", gridLabel: "3D camps", recipe: "painted-to-3d/3", makesScenery: false, models: true };

/**
 * A grid of each warband's camp made the way the design says: one row per warband, columns for the
 * ground, the fire and each thing of the warband's clutter (if the design makes them) and one per
 * building, each made in the warband's art style from its concept art. A warband gets only the
 * buildings and clutter its own camp has; the ground is painted over the planner's layout.
 */
export function campGrid(design: CampDesign, buildings: CampBuildings, planner: CampPlanner): FactoryGrid {
  return {
    id: design.grid,
    label: design.gridLabel,
    rowLabel: "Warband",
    columnLabel: "Piece",
    rowsOnRecords: { collection: WARBANDS, label: design.label },
    cellModels: design.models,
    // AI paints every piece, so a note on what isn't right steers a piece's tries, or the whole camp made again.
    notes: true,
    rows: (content) => (content.get(WARBANDS) ?? []).map((warband) => ({ id: idOf(warband), label: textOf(warband["name"], idOf(warband)) })),
    columns: (content) => columnsOf(content, design, buildings),
    cellFrom(content, rowId, columnId) {
      const warband = recordOf(content, WARBANDS, rowId);
      if (!warband) return { cannot: "No such warband" };
      const piece = pieceOf(columnId, design, { buildings: buildings(rowId), clutter: clutterOf(warband) }, planner);
      if (!piece) return null;
      const style = styleOf(warband);
      if ("cannot" in style) return style;
      const owner = { name: textOf(warband["name"], rowId), tagline: textOf(warband["tagline"]), look: textOf(warband["campLook"]) };
      return { from: { recipe: design.recipe, style: style.style, owner, piece: asJson(piece) } };
    },
  };
}

/** A thing lying about a warband's camp, as its record names it. */
interface CampClutter {
  readonly id: string;
  readonly name: string;
}

/** What stands in one warband's camp. */
interface CampContents {
  readonly buildings: readonly CampBuilding[];
  readonly clutter: readonly CampClutter[];
}

function columnsOf(content: ContentSnapshot, design: CampDesign, buildings: CampBuildings): readonly GridItem[] {
  const warbands = content.get(WARBANDS) ?? [];
  const seen = new Map<string, string>(design.makesScenery ? [[GROUND_COLUMN, "Ground"], [FIRE_COLUMN, "Campfire"]] : []);
  if (design.makesScenery) { for (const warband of warbands) for (const thing of clutterOf(warband)) if (!seen.has(thing.id)) seen.set(thing.id, thing.name); }
  for (const warband of warbands) for (const building of buildings(idOf(warband))) if (!seen.has(building.id)) seen.set(building.id, building.name);
  return [...seen].map(([id, label]) => ({ id, label }));
}

/** The things lying about a warband's camp, from its record: each name once, with an id of its own. */
function clutterOf(warband: JsonObject): readonly CampClutter[] {
  const things = new Map<string, string>();
  for (const name of asArray(warband[CLUTTER_KEY]).map((value) => textOf(value).trim())) {
    const id = `${CLUTTER_PREFIX}${slug(name)}`;
    if (slug(name) && !things.has(id)) things.set(id, name);
  }
  return [...things].map(([id, name]) => ({ id, name }));
}

function pieceOf(columnId: string, design: CampDesign, camp: CampContents, planner: CampPlanner): CampPiece | null {
  if (columnId === GROUND_COLUMN) return design.makesScenery ? { kind: "ground", layout: layoutOf(planner.plan([])) } : null;
  if (columnId === FIRE_COLUMN) return design.makesScenery ? { kind: "fire" } : null;
  const thing = design.makesScenery ? camp.clutter.find((candidate) => candidate.id === columnId) : undefined;
  if (thing) return { kind: "clutter", ...thing };
  const building = camp.buildings.find((candidate) => candidate.id === columnId);
  return building ? { kind: "building", ...building } : null;
}

/** The warband's art, as every piece of its camp is drawn in its style, or what to do first. */
function styleOf(warband: JsonObject): { readonly style: JsonObject } | { readonly cannot: string } {
  const { conceptArt = null, styleWords = [], seed = 0 } = artOf(warband);
  if (!conceptArt) return { cannot: "Give the warband its concept art first: its camp is drawn in its style." };
  return { style: { conceptArt, styleWords, seed } };
}

/** Plain data as JSON, as it is sent to the local server. */
function asJson(value: CampPiece): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}
