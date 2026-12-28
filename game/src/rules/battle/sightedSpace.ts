import type { Board, DoorId } from "../../domain/battle/board";
import type { Point } from "../../domain/battle/point";
import type { Storeys } from "./hexPlaces";
import { Sightlines } from "./sightlines";

/** What the ground of a battle is made from: what stands on it, and the storeys of its houses. */
export type Ground = Pick<Board, "width" | "depth" | "obstacles"> & Storeys;

/** The part of a space that has nothing to do with its cells: what hides what, as its doors are now. */
export abstract class SightedSpace {
  private readonly board: Pick<Board, "obstacles"> & Storeys;
  /** What is hidden from where while no door is open. */
  private readonly sightlines: Sightlines;
  /** The space as it was last asked for with some doors open, which it is until one moves. */
  private lastOpen: { readonly doors: string; readonly space: SightedSpace } | null = null;

  constructor(board: Pick<Board, "obstacles"> & Storeys) {
    this.board = board;
    this.sightlines = new Sightlines(board, []);
  }

  canSee(from: Point, to: Point): boolean {
    return this.sightlines.canSee(from, to);
  }

  withOpen(doors: readonly DoorId[]): this {
    const named = doors.join(" ");
    if (this.lastOpen?.doors !== named) {
      // The same in all but what hides what, as a door bars nobody's way.
      const space = Object.assign(Object.create(this) as this, { sightlines: new Sightlines(this.board, doors) });
      this.lastOpen = { doors: named, space };
    }
    return this.lastOpen.space as this;
  }

  /** Whether a wall or a closed door stands between two spots next to each other. */
  protected isWalledOff(one: Point, other: Point): boolean {
    return this.sightlines.isWalledOff(one, other);
  }
}
