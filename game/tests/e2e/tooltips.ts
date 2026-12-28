import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** The one sheet that tells of whatever the mouse is on. */
export const tooltip = (page: Page): Locator => page.locator(".tooltip");

/** Nothing on the page has words that the browser would show on a sheet of its own. */
export const expectOwnTips = (page: Page, screen: string): Promise<void> => expect(page.locator("[title], svg title"), `${screen}: a hover text of the browser's`).toHaveCount(0);

/** Rests the mouse on something and waits for the sheet that says these words, whole in the window and clear of it. */
export async function expectTold(page: Page, thing: Locator, words: string | RegExp): Promise<void> {
  // A button that can't be pressed says why, though it can't be clicked.
  await thing.hover({ force: true });
  await expect(tooltip(page)).toHaveText(words);
  await expect(tooltip(page)).toBeInViewport({ ratio: 1 });
  const [sheet, told] = await Promise.all([tooltip(page).boundingBox(), thing.boundingBox()]);
  if (!sheet || !told) throw new Error("The sheet or what it tells of is gone");
  expect(sheet.y + sheet.height <= told.y || sheet.y >= told.y + told.height, "clear of what it tells of").toBe(true);
}
