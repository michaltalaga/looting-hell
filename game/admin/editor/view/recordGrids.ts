import type { FactoryGrid } from "../grids.ts";
import type { Path } from "../paths.ts";
import type { GridBoard } from "./gridBoard.ts";

/** The grids that make things for records, where the local server makes them: which has rows on a collection's pages, and which has cells on the items of a record's list. */
export class RecordGrids {
  private readonly grids: readonly FactoryGrid[];
  readonly board: GridBoard | null;

  constructor(grids: readonly FactoryGrid[], board: GridBoard | null) {
    this.grids = board ? grids.filter(({ putAway }) => !putAway) : [];
    this.board = board;
  }

  /** Those whose rows are this collection's records. */
  onRecordsOf(collectionId: string): readonly FactoryGrid[] {
    return this.grids.filter((grid) => grid.rowsOnRecords?.collection === collectionId);
  }

  /** What each grid whose columns are the items of a record's list has for one of them. */
  onItem<T>(collectionId: string, path: Path, take: (grid: FactoryGrid, board: GridBoard, label: string) => T): T[] {
    const { board } = this;
    if (!board || path.length !== 1) return [];
    return this.onRecordsOf(collectionId).flatMap((grid) => (grid.cellsOnItems?.list === path[0] ? [take(grid, board, grid.cellsOnItems.label)] : []));
  }
}
