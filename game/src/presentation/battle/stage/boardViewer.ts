import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import { between } from "../../../domain/shares";
import type { Sight } from "../boardSight";
import { HIGHEST_PITCH, LEAST_HIGH, LOWEST_PITCH, mostHigh } from "../boardSight";

/** Somebody who looks at a board: they move over it, turn and come nearer, and never look past its edges, nor from too low, too high, too near or too far. */
export class BoardViewer {
  private board: BoardPicture | null = null;
  private seen: Sight | null = null;

  /** How they look at the board now; null before there is one. */
  get sight(): Sight | null {
    return this.seen;
  }

  /** Looks at this board from now on, so. */
  show(board: BoardPicture, sight: Sight): void {
    this.board = board;
    this.lookFrom(sight);
  }

  lookFrom({ aim, yaw, pitch, metresHigh }: Sight): void {
    const { board } = this;
    if (!board) return;
    this.seen = {
      aim: { x: between(aim.x, 0, board.width), z: between(aim.z, 0, board.depth) },
      yaw,
      pitch: between(pitch, LOWEST_PITCH, HIGHEST_PITCH),
      metresHigh: between(metresHigh, LEAST_HIGH, mostHigh(board)),
    };
  }

  /** Moves what they look at across the board, in metres to their right and forward. */
  pan(right: number, forward: number): void {
    this.change(({ aim, yaw }) => {
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
      return { aim: { x: aim.x + cos * right + sin * forward, z: aim.z - sin * right + cos * forward } };
    });
  }

  /** Goes round what they look at by this angle, in radians: more than 0 to look farther left. */
  turn(radians: number): void {
    this.change(({ yaw }) => ({ yaw: yaw - radians }));
  }

  /** Comes nearer (more than 0) or goes farther off (less than 0): by e (about 2.7) times for each 1. */
  zoom(steps: number): void {
    this.change(({ metresHigh }) => ({ metresHigh: metresHigh * Math.exp(-steps) }));
  }

  private change(how: (sight: Sight) => Partial<Sight>): void {
    if (this.seen) this.lookFrom({ ...this.seen, ...how(this.seen) });
  }
}
