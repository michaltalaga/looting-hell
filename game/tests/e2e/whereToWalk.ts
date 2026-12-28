import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { headUnder, turnWheel } from "./battlePage.ts";
import { framesDrawn } from "./pictures.ts";

// Where on a battle's board a fighter can be sent by a click. The band gets to where it is noticed in real time, so who and what stands round
// a fighter then is another in each run: no spot is known to be free, and the game is asked for one.

/** A spot of the window, in pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** One of the player's fighters on the screen: their portrait, and the name over their head once they are chosen or pointed at. */
export interface Mine {
  readonly chip: Locator;
  readonly tag: Locator;
}

/** How far apart the spots are that are tried, in pixels: less than a hex takes in a small window. */
const APART = { across: 40, down: 24 };
/** How many rows of them there are to each side of whoever is to walk. */
const ROWS = 12;
/** How many times larger a hex is across than from its front to its back, as the board is seen from above and from the side. */
const FORESHORTENED = 1.6;
/** Two spots so far apart are never on one hex, in pixels of a small window. */
const ANOTHER_HEX = 100;
/** How much further out the view goes where two don't fit into it, in the pixels a wheel reports, and how often at most. */
const FURTHER_OUT = 120;
const TIMES_FURTHER_OUT = 6;

const between = (one: Spot, other: Spot) => Math.hypot(one.x - other.x, one.y - other.y);

/** The spots round this one inside the window, the nearest on the ground first. */
function spotsRound(from: Spot, { width, height }: { readonly width: number; readonly height: number }): readonly Spot[] {
  const rows = Array.from({ length: 2 * ROWS + 1 }, (_, row) => row - ROWS);
  const onGround = ({ x, y }: Spot) => Math.hypot(x - from.x, (y - from.y) * FORESHORTENED);
  return rows
    .flatMap((down) => rows.map((across) => ({ x: from.x + across * APART.across, y: from.y + down * APART.down })))
    .filter(({ x, y }) => x > 0 && y > 0 && x < width && y < height)
    .toSorted((one, other) => onGround(one) - onGround(other));
}

/** The nearest spot to the fighter chosen, whose name tag this is, where a click sends them, as the board says while the mouse is there; `taken` is where somebody else is to go. */
export async function whereToWalk(page: Page, tag: Locator, taken?: Spot): Promise<Spot> {
  const board = page.getByTestId("battlefield");
  const spots = spotsRound(headUnder(await atRest(tag)), page.viewportSize()!);
  for (const spot of spots.filter((each) => !taken || between(each, taken) > ANOTHER_HEX)) {
    await page.mouse.move(spot.x, spot.y);
    await framesDrawn(page);
    if (await board.evaluate((canvas) => canvas.hasAttribute("data-walks-there"))) return spot;
  }
  throw new Error("The board shows no hex that the fighter chosen could walk to");
}

/** Where whoever this tag is over stands in the picture, once that stays where it is: the same whether they are chosen or only pointed at. */
async function placeUnder(tag: Locator): Promise<string> {
  await atRest(tag);
  return tag.evaluate(({ style }) => `${style.left} ${style.top}`);
}

/**
 * Where a click sends each of these two, seen from where the view stays as either of them is chosen, and leaves the first one chosen. The view
 * goes to whoever is chosen near its edge, so for two who are far apart it is taken further out first.
 */
export async function whereBothWalk(page: Page, first: Mine, second: Mine): Promise<readonly [Spot, Spot]> {
  for (let times = 0; times <= TIMES_FURTHER_OUT; times++) {
    await first.chip.click();
    const place = await placeUnder(first.tag);
    await second.chip.click();
    await atRest(second.tag);
    await first.chip.hover();
    if ((await placeUnder(first.tag)) === place) {
      const forSecond = await whereToWalk(page, second.tag);
      await first.chip.click();
      return [await whereToWalk(page, first.tag, forSecond), forSecond];
    }
    await turnWheel(page, FURTHER_OUT, 0.5, 0.5);
  }
  throw new Error("The view never holds both fighters");
}
