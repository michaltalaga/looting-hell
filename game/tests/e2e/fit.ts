import type { Page } from "@playwright/test";
import { expectButtonsInCorners } from "./buttonPlaces.ts";
import { expect } from "./fixtures.ts";
import { expectOwnFonts } from "./ownFonts.ts";
import { expectOwnTips } from "./tooltips.ts";

// Every screen fits the window of a laptop, so that nothing on it has to be scrolled to, and is written in the game's own fonts, on its hover texts too. What fits a low window fits a tall one.

const LAPTOPS = [{ width: 1536, height: 730 }, { width: 1366, height: 633 }];

/** What scrolls down on the page, by its class: the page itself or a box on it. */
const scrolling = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll("body *")]
      .filter((part) => part.scrollHeight > part.clientHeight + 1 && (part === document.documentElement || (part.checkVisibility() && /auto|scroll/.test(getComputedStyle(part).overflowY))))
      .map((part) => (part === document.documentElement ? "the page" : part.className))
  );

/** Checks the page as it stands, its fonts, its hover texts, its size and where its buttons stand in each laptop's window, and leaves it in the last one. */
export async function expectToFit(page: Page, screen: string) {
  await expectOwnFonts(page, screen);
  await expectOwnTips(page, screen);
  for (const size of LAPTOPS) {
    await page.setViewportSize(size);
    await expect.poll(() => scrolling(page), `${screen} at ${size.width} by ${size.height}`).toEqual([]);
    await expectButtonsInCorners(page, `${screen} at ${size.width} by ${size.height}`);
  }
}
