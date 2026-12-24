import type { Locator } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** A page that draws in 3D without a graphics card answers only between frames, seconds apart: leave it time. */
const ANSWERED = { timeout: 90_000 };

/** Waits until every one of these pictures has come and can be shown. */
export async function expectPicturesShown(pictures: Locator): Promise<void> {
  await expect.poll(() => pictures.evaluateAll((all) => all.length > 0 && all.every((picture) => (picture as HTMLImageElement).naturalWidth > 0)), ANSWERED).toBe(true);
}
