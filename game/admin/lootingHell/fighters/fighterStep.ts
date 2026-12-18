import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";

/** What a fighter is made from, as its cell in the fighters' grid gives it. */
export interface FighterOrder {
  /** The warband's and the fighter type's ids: the cell's row and column. */
  readonly warbandId: string;
  readonly typeId: string;
  readonly theme: { readonly styleWords: readonly string[]; readonly palette: readonly string[]; readonly seed: number };
  readonly warband: { readonly name: string; readonly tagline: string };
  readonly fighter: { readonly name: string; readonly look: JsonObject };
  readonly body: { readonly name: string; readonly spec: Json };
  /** What the fighter wears: its sewing pattern's numbers. */
  readonly garment: { readonly name: string; readonly pattern: Json };
}

/** Where a fighter's files go while it is made. */
export interface FighterPlaces {
  /** The fighter's folder in the game, swapped in once every step is done. */
  readonly folder: string;
  /** A scratch folder for this make, emptied after it. */
  readonly scratch: string;
}

/** A fighter part way through the steps that make it: the files made so far, by name (such as `cloth`), each a path on this machine. */
export interface FighterWork {
  readonly order: FighterOrder;
  readonly files: ReadonlyMap<string, string>;
}

/** What a step made: the work with its files, and a picture of what it made, for the editor to show. */
export interface FighterStepDone {
  readonly work: FighterWork;
  readonly picture: string | null;
}

/**
 * One step of making a fighter, such as drawing its cloth or putting it together in Blender.
 * The steps run in order, each from what the ones before made, and each leaves a picture, so a fighter
 * that comes out wrong shows which step to improve. A step is changed or added without touching the others.
 */
export interface FighterStep {
  /** A short name, used in the name of the picture it leaves, such as `cloth`. */
  readonly id: string;
  run(work: FighterWork, places: FighterPlaces, say: (line: string) => void): Promise<FighterStepDone>;
}

/** The work with one more file. */
export function withFile(work: FighterWork, name: string, path: string): FighterWork {
  return { ...work, files: new Map([...work.files, [name, path]]) };
}

/** A file an earlier step made, or a failure saying which step must come first. */
export function fileOf(work: FighterWork, name: string): string {
  const file = work.files.get(name);
  if (!file) throw new Error(`No ${name} has been made yet: its step comes first`);
  return file;
}

/** The order a cell's `from` gives, or a failure saying what is missing. */
export function fighterOrder(warbandId: string, typeId: string, from: Json): FighterOrder {
  if (!isJsonObject(from)) throw new Error("A fighter is made from its warband's art theme, its fighter type, its body and its garment");
  const part = (key: string): JsonObject => (isJsonObject(from[key]) ? from[key] : {});
  const theme = part("theme");
  const warband = part("warband");
  const fighter = part("fighter");
  const body = part("body");
  const garment = part("garment");
  return {
    warbandId,
    typeId,
    theme: { styleWords: asArray(theme["styleWords"]).map((word) => textOf(word)).filter(Boolean), palette: asArray(theme["palette"]).map((colour) => textOf(colour)).filter(Boolean), seed: typeof theme["seed"] === "number" ? theme["seed"] : 0 },
    warband: { name: textOf(warband["name"]), tagline: textOf(warband["tagline"]) },
    fighter: { name: textOf(fighter["name"], typeId), look: isJsonObject(fighter["look"]) ? fighter["look"] : {} },
    body: { name: textOf(body["name"]), spec: body["spec"] ?? null },
    garment: { name: textOf(garment["name"]), pattern: garment["pattern"] ?? null },
  };
}
