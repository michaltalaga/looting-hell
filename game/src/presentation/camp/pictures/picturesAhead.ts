import type { PictureRoom, PictureSize } from "../../ui/piece";
import type { Leisure } from "./leisure";
import type { AskPicture } from "./picturesThrough";

/** A picture that is going to be shown, and how: in a place of this size, on a screen this sharp. */
export interface Foreseen extends Pick<PictureRoom, "sharpness"> {
  readonly size: PictureSize;
  readonly ask: AskPicture;
}

/** Has pictures ready before anybody comes to look at them, a bit at a time, in moments of leisure. */
export class PicturesAhead {
  private readonly leisure: Leisure;
  /** Stands for what is had ready now, so that it is dropped once something else is. */
  private now: object | null = null;

  constructor(leisure: Leisure) {
    this.leisure = leisure;
  }

  /** Has all of these ready in this order, in place of those before: each says, when its turn comes, what is going to be shown. Resolves once they are there, to whether they were still wanted by then. */
  async haveReady(views: readonly (() => readonly Foreseen[])[]): Promise<boolean> {
    const now = {};
    this.now = now;
    const isWanted = () => this.now === now;
    const coming: Promise<unknown>[] = [];
    let took = 0;
    for (const foresee of views) {
      await this.leisure(took);
      if (!isWanted()) return false;
      const began = performance.now();
      for (const { size, sharpness, ask } of foresee()) coming.push(ask({ isWanted, isAhead: true, sharpness, sizeNow: () => size, laidOut: () => Promise.resolve(size) }));
      took = performance.now() - began;
    }
    await Promise.all(coming);
    return isWanted();
  }

  stop(): void {
    this.now = null;
  }
}
