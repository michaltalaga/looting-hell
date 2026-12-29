import type { FramePace } from "../../camp/framePace";

/** What has things on a page move, picture by picture. */
export interface Frames {
  /** Calls back before the page is drawn next, with the time in milliseconds. */
  readonly nextFrame: (callback: (now: number) => void) => void;
  readonly pace: FramePace;
  /** Whether the player wants nothing to move: then all is there at once. */
  readonly isStill: () => boolean;
}

/** Calls `goOn` before every picture of the page, with how many seconds have gone by since the one before, for as long as it says so. */
export function everyFrame({ nextFrame, pace }: Frames, goOn: (passed: number) => boolean): void {
  let last: number | null = null;
  const show = (now: number) => {
    const apart = last === null ? 0 : (now - last) / 1000;
    last = now;
    if (goOn(pace(apart).reduce((sum, step) => sum + step, 0))) nextFrame(show);
  };
  nextFrame(show);
}
