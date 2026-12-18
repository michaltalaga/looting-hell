import type { Json } from "./json.ts";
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
 * Things a factory makes, laid out as a grid: one row per owner (such as a warband or an art theme), one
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
  rows(content: ContentSnapshot): readonly GridItem[];
  columns(content: ContentSnapshot): readonly GridItem[];
  /**
   * What a cell is made from, or why it can't be made yet (such as a warband with no art theme), or null
   * where the grid has no cell at all (such as a fighter type the warband doesn't have).
   */
  cellFrom(content: ContentSnapshot, rowId: string, columnId: string): { readonly from: Json } | { readonly cannot: string } | null;
}

/** What each cell was made from, by row id, then column id, as the local server remembers it. */
export type GridMadeFrom = Readonly<Record<string, Readonly<Record<string, Json>>>>;

/** How a cell stands: never made, made from what it gives now, made from something else, or not makeable yet. */
export type CellState = "missing" | "ready" | "outdated" | "cannot";

const STATE_OF_MADE = { none: "missing", current: "ready", outdated: "outdated" } as const;

export function cellState(wanted: { readonly from: Json } | { readonly cannot: string }, madeFrom: Json | undefined): CellState {
  if ("cannot" in wanted) return "cannot";
  return STATE_OF_MADE[madeState(wanted.from, madeFrom)];
}

/** A grid's cells on the local server: what each was made from, making one, and reading its files. */
export interface GridCells {
  madeFrom(gridId: string): Promise<GridMadeFrom>;
  /** Makes a cell from what is given, telling each line the tool prints as it comes, and the job it runs as once it starts. */
  make(gridId: string, rowId: string, columnId: string, from: Json, onLine: (line: string) => void, onJob?: (jobId: string) => void): Promise<MakeResult>;
  /** Where the cell's preview picture can be read. */
  previewUrl(gridId: string, rowId: string, columnId: string): string;
  /** Where the cell's 3D model can be read, for a grid whose cells are models. */
  modelUrl(gridId: string, rowId: string, columnId: string): string;
  /** The pictures the tool left of its steps while it made the cell, in order: where each can be read. */
  stepUrls(gridId: string, rowId: string, columnId: string): Promise<readonly string[]>;
}
