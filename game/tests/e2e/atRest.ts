import type { Locator } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** For how many frames in a row a thing has to stay where it is. */
const FRAMES_AT_REST = 3;
/** How long the view may take to come to rest: drawn on the CPU, a glide of a second takes many. */
const COMES_TO_REST = { timeout: 90_000 };

/** The part of the window something takes, in pixels. */
export type Box = NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>;

/**
 * Where a thing seen in 3D is once it stays there: a view glides on for a while after a click or a key, and what was measured meanwhile
 * is clicked beside. Ask for it before pointing at anything in a view, and before comparing where it is.
 */
export async function atRest(thing: Locator): Promise<Box> {
  const stayed = () =>
    thing.evaluate(async (element, frames) => {
      const place = () => JSON.stringify(element.getBoundingClientRect());
      const before = place();
      for (let frame = 0; frame < frames; frame++) await new Promise(requestAnimationFrame);
      return place() === before;
    }, FRAMES_AT_REST);
  await expect.poll(stayed, COMES_TO_REST).toBe(true);
  const box = await thing.boundingBox(COMES_TO_REST);
  if (!box) throw new Error("What came to rest isn't in sight");
  return box;
}
