import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** A page that draws in 3D without a graphics card answers only between frames, seconds apart: leave it time. */
const ANSWERED = { timeout: 90_000 };

/** Waits until every one of these pictures has come and can be shown. */
export async function expectPicturesShown(pictures: Locator): Promise<void> {
  await expect.poll(() => pictures.evaluateAll((all) => all.length > 0 && all.every((picture) => (picture as HTMLImageElement).naturalWidth > 0)), ANSWERED).toBe(true);
}

/** Waits until the page has drawn anew, so that what it says of itself is about what was just done. */
export async function framesDrawn(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

/** How many pixels of a screenshot are of a colour wanted, given as red, green and blue from 0 to 255. */
export async function countPixels(page: Page, picture: Buffer, wanted: (red: number, green: number, blue: number) => boolean): Promise<number> {
  // The page reads the picture, as Node can't, and says how often each colour is in it.
  const colours = await page.evaluate(async (png) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const counts = new Map<number, number>();
    for (let at = 0; at < data.length; at += 4) {
      const colour = data[at]! * 65_536 + data[at + 1]! * 256 + data[at + 2]!;
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
    }
    return [...counts];
  }, picture.toString("base64"));
  return colours.filter(([colour]) => wanted(Math.floor(colour / 65_536), Math.floor(colour / 256) % 256, colour % 256)).reduce((sum, [, count]) => sum + count, 0);
}
