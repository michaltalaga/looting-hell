import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";
import { DRAWN } from "./patience.ts";

/** Waits until every one of these pictures has come and can be shown. */
export async function expectPicturesShown(pictures: Locator): Promise<void> {
  await expect.poll(() => pictures.evaluateAll((all) => all.length > 0 && all.every((picture) => (picture as HTMLImageElement).naturalWidth > 0)), DRAWN).toBe(true);
}

/** Waits until something is painted on this canvas. */
export async function expectDrawn(canvas: Locator): Promise<void> {
  await expect.poll(() => canvas.evaluate((drawn: HTMLCanvasElement) => drawn.width > 0 && drawn.height > 0 && drawn.getContext("2d")!.getImageData(0, 0, drawn.width, drawn.height).data.some((value) => value > 0)), DRAWN).toBe(true);
}

/** Waits until the page has drawn anew, so that what it says of itself is about what was just done. */
export async function framesDrawn(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

/** A colour as red, green and blue from 0 to 255, and how many pixels of a picture have it. */
type Counted = readonly [red: number, green: number, blue: number, pixels: number];

/** A part of a screenshot, in its pixels. */
export interface PictureSpot {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How often each colour is in a screenshot, or in a part of it. The page reads it, as Node can't. */
async function coloursIn(page: Page, picture: Buffer, part?: PictureSpot): Promise<readonly Counted[]> {
  const colours = await page.evaluate(async ({ url, spot }) => {
    const whole = await (await fetch(url)).blob();
    const bitmap = spot ? await createImageBitmap(whole, spot.x, spot.y, spot.width, spot.height) : await createImageBitmap(whole);
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const counts = new Map<number, number>();
    for (let at = 0; at < data.length; at += 4) {
      const colour = data[at]! * 65_536 + data[at + 1]! * 256 + data[at + 2]!;
      counts.set(colour, (counts.get(colour) ?? 0) + 1);
    }
    return [...counts];
  }, { url: shownAs(picture), spot: part });
  return colours.map(([colour, pixels]) => [Math.floor(colour / 65_536), Math.floor(colour / 256) % 256, colour % 256, pixels]);
}

/** How many pixels of a screenshot are of a colour wanted, given as red, green and blue from 0 to 255. */
export async function countPixels(page: Page, picture: Buffer, wanted: (red: number, green: number, blue: number) => boolean): Promise<number> {
  return (await coloursIn(page, picture)).filter(([red, green, blue]) => wanted(red, green, blue)).reduce((sum, [, , , pixels]) => sum + pixels, 0);
}

/** How bright a screenshot, or a part of it, is all in all, from 0 for black to 255 for white. */
export async function brightnessOf(page: Page, picture: Buffer, part?: PictureSpot): Promise<number> {
  const colours = await coloursIn(page, picture, part);
  const sum = (of: (counted: Counted) => number) => colours.reduce((total, counted) => total + of(counted), 0);
  return sum(([red, green, blue, pixels]) => ((red + green + blue) / 3) * pixels) / sum(([, , , pixels]) => pixels);
}

/** A screenshot as an address the page can load it from. */
export const shownAs = (picture: Buffer): string => `data:image/png;base64,${picture.toString("base64")}`;

/** The share of neighbouring pixels in a picture, by its address, that differ only where squares of this size meet: 1 when it is all whole squares, as pixel art is. */
export async function inSquaresOf(page: Page, url: string, size: number): Promise<number> {
  return page.evaluate(async ({ url: from, size: side }) => {
    const bitmap = await createImageBitmap(await (await fetch(from)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const changes = Array.from({ length: side }, () => 0);
    for (let y = 0; y < height; y += 1) {
      for (let x = 1; x < width; x += 1) {
        const at = (y * width + x) * 4;
        if (data[at] !== data[at - 4] || data[at + 1] !== data[at - 3] || data[at + 2] !== data[at - 2]) changes[x % side]! += 1;
      }
    }
    return Math.max(...changes) / changes.reduce((sum, count) => sum + count, 0);
  }, { url, size });
}

/** So many pixels at least are the red of the glow deep in the gate of Hell, wherever the gate is in sight. */
export const GLOW = 500;
/** How many pixels of the 3D picture in a view are the red of the glow deep in the gate of Hell. */
export async function glowOfHell(page: Page, view: Locator, { timeout }: { readonly timeout: number }): Promise<number> {
  const picture = await view.locator(".view-canvas").screenshot({ style: ".view-overlay { visibility: hidden }", timeout });
  return countPixels(page, picture, (red, green, blue) => red > 100 && green < red * 0.35 && blue < red * 0.4);
}
