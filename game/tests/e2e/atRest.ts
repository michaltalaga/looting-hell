import type { Locator } from "@playwright/test";
import { expect } from "./fixtures.ts";
import { DRAWN } from "./patience.ts";

/** For how many frames in a row a thing has to stay where it is. */
const FRAMES_AT_REST = 3;
/** For how many frames it is watched before it is looked for on the page anew, as it may have been made again meanwhile. */
const FRAMES_WATCHED = 20;

/** The part of the window something takes, in pixels. */
export type Box = NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>;

/**
 * Where a thing seen in 3D is once it stays there: a view glides on for a while after a click or a key, and what was measured meanwhile
 * is clicked beside. Ask for it before pointing at anything in a view, and before comparing where it is.
 * The page itself watches it from frame to frame: while it draws on the CPU, each question put to it waits for a frame or more.
 */
export async function atRest(thing: Locator): Promise<Box> {
  let box: Box | null = null;
  const comesToRest = async () => {
    box = await thing.evaluate(async (element, { enough, watched }) => {
      const place = () => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      let [at, still] = [place(), 0];
      for (let frame = 0; frame < watched && still < enough; frame++) {
        await new Promise(requestAnimationFrame);
        const now = place();
        still = JSON.stringify(now) === JSON.stringify(at) ? still + 1 : 0;
        at = now;
      }
      const isInSight = at.width > 0 && at.height > 0;
      return still >= enough && isInSight ? at : null;
    }, { enough: FRAMES_AT_REST, watched: FRAMES_WATCHED });
    return box !== null;
  };
  await expect.poll(comesToRest, DRAWN).toBe(true);
  return box!;
}
