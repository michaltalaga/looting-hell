import { isJsonObject, textOf } from "./json.ts";
import type { Json, JsonObject } from "./json.ts";
import { madeState } from "./madeFiles.ts";
import type { MakeResult } from "./madeFiles.ts";
import type { ContentSnapshot } from "./schema.ts";

/** Where the page reads a grid's cells, asks for one to be made, and reads its files and step pictures. */
export const GRIDS_API = "/api/grids";

/** The task of making a grid's cell, on the job board. */
export const CELL_TASK = "cell";

/** A row or a column of a grid: what it stands for and what it is called. */
export interface GridItem {
  readonly id: string;
  readonly label: string;
}

/**
 * Things a factory makes, laid out as a grid: one row per owner (such as a warband), one
 * column per kind of thing (such as a fighter type or a UI component). Each cell is made by a tool on the
 * local server from what `cellFrom` gives; the editor shows which cells are missing or out of date, and
 * makes one, a row or all. The editor knows no game: rows, columns and what a cell is made from come from
 * the game's provider.
 */
export interface FactoryGrid {
  readonly id: string;
  readonly label: string;
  /** What a row and a column stand for, as in "Warband" and "Fighter type". */
  readonly rowLabel: string;
  readonly columnLabel: string;
  /**
   * Where each row's cells are shown besides the grid's page: on the page of the record the row stands
   * for, under this title, such as "UI kit" on each warband's page. The rows' ids are then those records' ids.
   */
  readonly rowsOnRecords?: { readonly collection: string; readonly label: string };
  /**
   * Where each cell is also shown, for a grid whose rows are records: in the item of the record's list
   * whose id is the cell's column, under this title, such as each fighter type's look on its warband's page.
   */
  readonly cellsOnItems?: { readonly list: string; readonly label: string };
  /** Whether each made cell is a 3D model besides its preview picture, shown on its record's page to be turned and looked at from every side. */
  readonly cellModels?: boolean;
  /**
   * Where a note steers how a cell is made, as it does where AI draws it: an example of one. A piece's
   * tries, and a whole row made again, can then be given a note. Without it, a try only varies the cell.
   */
  readonly notes?: { readonly suchAs: string };
  /** Out of date, as a collection put away is: in no menu and on no record's page, though its address still opens it. */
  readonly putAway?: true;
  rows(content: ContentSnapshot): readonly GridItem[];
  columns(content: ContentSnapshot): readonly GridItem[];
  /**
   * What a cell is made from, or why it can't be made yet (such as a warband with no concept art), or null
   * where the grid has no cell at all (such as a fighter type the warband doesn't have).
   */
  cellFrom(content: ContentSnapshot, rowId: string, columnId: string): { readonly from: Json } | { readonly cannot: string } | null;
}

/** What each cell was made from, by row id, then column id, as the local server remembers it. */
export type GridMadeFrom = Readonly<Record<string, Readonly<Record<string, Json>>>>;

/** How a cell stands: never made, made from what it gives now, made from something else, or not makeable yet. */
export type CellState = "missing" | "ready" | "outdated" | "cannot";

const STATE_OF_MADE = { none: "missing", current: "ready", outdated: "outdated" } as const;

/** How a cell stands; how its version in use was steered doesn't make it out of date. */
export function cellState(wanted: { readonly from: Json } | { readonly cannot: string }, madeFrom: Json | undefined): CellState {
  if ("cannot" in wanted) return "cannot";
  return STATE_OF_MADE[madeState(wanted.from, unsteered(madeFrom))];
}

/**
 * How a cell's make was steered away from its plain result, for when that result isn't right: a note on
 * what to change, and a variation that makes another try of the same thing come out differently (0 for
 * the plain one). Its tool reads it from what the cell is made from, under `steer`.
 */
export interface Steer {
  readonly note: string;
  readonly variation: number;
}

export const NO_STEER: Steer = { note: "", variation: 0 };
const STEER = "steer";

/** What a cell is made from, steered: unchanged for no steer, so plain cells stay as they were. */
export function steered(from: Json, steer: Steer): Json {
  if (!isJsonObject(from)) return from;
  const plain = withoutSteer(from);
  return steer.note === "" && steer.variation === 0 ? plain : { ...plain, [STEER]: { note: steer.note, variation: steer.variation } };
}

/** How what a cell was made from was steered. */
export function steerOf(from: Json | undefined): Steer {
  const steer = isJsonObject(from) ? from[STEER] : undefined;
  if (!isJsonObject(steer)) return NO_STEER;
  return { note: textOf(steer["note"]), variation: typeof steer["variation"] === "number" ? steer["variation"] : 0 };
}

/** What a cell was made from, without how it was steered. */
export function unsteered(from: Json | undefined): Json | undefined {
  return isJsonObject(from) ? withoutSteer(from) : from;
}

function withoutSteer(from: JsonObject): JsonObject {
  const { [STEER]: _steer, ...plain } = from;
  return plain;
}

/** One version of a cell kept on this machine: every make is kept, so a better older one can be put back in use. */
export interface CellVersion {
  readonly id: string;
  /** The note it was made with, if any. */
  readonly note: string;
  /** Whether it is the one the game has now. */
  readonly inUse: boolean;
}

/** How many more tries of a cell one click makes, to pick from. */
export const TRIES = 4;

/** A grid's cells on the local server: what each was made from, making one, and reading its files. */
export interface GridCells {
  madeFrom(gridId: string): Promise<GridMadeFrom>;
  /** Makes a cell from what is given and puts it in use, telling each line the tool prints as it comes, and the job it runs as once it starts. */
  make(gridId: string, rowId: string, columnId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult>;
  /** Makes more tries of a cell, each varied and steered by the note in what is given, kept as versions to pick from but not put in use. */
  tryMore(gridId: string, rowId: string, columnId: string, from: Json, count: number, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult>;
  /** The cell's versions kept on this machine, newest first. */
  versions(gridId: string, rowId: string, columnId: string): Promise<readonly CellVersion[]>;
  /** Where a version's preview picture can be read. */
  versionPreviewUrl(gridId: string, rowId: string, columnId: string, versionId: string): string;
  /** Puts a version of the cell in use: its files become the cell's. */
  use(gridId: string, rowId: string, columnId: string, versionId: string): Promise<void>;
  /** Where the cell's preview picture can be read. */
  previewUrl(gridId: string, rowId: string, columnId: string): string;
  /** Where the cell's 3D model can be read, for a grid whose cells are models. */
  modelUrl(gridId: string, rowId: string, columnId: string): string;
  /** The pictures the tool left of its steps while it made the cell, in order: where each can be read. */
  stepUrls(gridId: string, rowId: string, columnId: string): Promise<readonly string[]>;
}
