import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { headUnder, turnWheel } from "./battlePage.ts";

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

/** How far apart the spots are that are tried, in pixels: less than a step takes in a small window. */
const APART = { across: 40, down: 24 };
/** How many rows of them there are to each side of whoever is to walk. */
const ROWS = 12;
/** How many times larger a circle on the ground is across than from its front to its back, as the board is seen from above and from the side. */
const FORESHORTENED = 1.6;
/** Two who go to spots so far apart never crowd each other, in pixels of a small window. */
const WELL_APART = 100;
/** How many spots are tried at most, the nearest first: where none of so many will do, none will. */
const MOST_TRIED = 80;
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

/** The nearest spot to the fighter chosen, whose name tag this is, where a click sends them, as the board says while the mouse is there; `away` is how far off it is at least, in pixels. */
export async function whereToWalk(page: Page, tag: Locator, away = 0): Promise<Spot> {
  const head = await headOf(tag);
  return walksNear(page, head, (spot) => between(spot, head) >= away);
}

/** Where the head of whoever this tag is over is in the window, once that stays where it is. */
const headOf = async (tag: Locator): Promise<Spot> => headUnder(await atRest(tag));

/**
 * The same for a fighter chosen whose head is here, in a view that has come to rest already; `suits` says which spots will do.
 * The page itself is told of the mouse on one spot after another: while it draws on the CPU, each move of the real mouse and each question
 * put to it waits for a frame or more, and with others round the fighter dozens of spots may be tried.
 */
async function walksNear(page: Page, head: Spot, suits: (spot: Spot) => boolean = () => true): Promise<Spot> {
  const spots = spotsRound(head, page.viewportSize()!).filter(suits).slice(0, MOST_TRIED);
  // Off the portraits first: whoever's portrait it is on is the one pointed at, wherever else the page is told it is.
  await page.mouse.move(head.x, head.y);
  const walkedTo = await page.getByTestId("battlefield").evaluate(async (board, tried) => {
    const picture = board.querySelector("canvas")!;
    for (const spot of tried.filter(({ x, y }) => document.elementFromPoint(x, y) === picture)) {
      picture.dispatchEvent(new PointerEvent("pointermove", { clientX: spot.x, clientY: spot.y, pointerType: "mouse", bubbles: true }));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (board.classList.contains("would-walk")) return spot;
    }
    return null;
  }, spots);
  if (!walkedTo) throw new Error("The board shows no spot that the fighter chosen could walk to");
  return walkedTo;
}

/** Those of these spots where nothing is laid over the board. */
async function uncovered(page: Page, spots: readonly Spot[]): Promise<readonly Spot[]> {
  return page.getByTestId("battlefield").evaluate((board, tried) => tried.filter(({ x, y }) => document.elementFromPoint(x, y) === board.querySelector("canvas")), spots);
}

/** Where whoever this tag is over stands in the picture: the same whether they are chosen or only pointed at, which makes the tag itself larger or smaller. */
const placeUnder = (tag: Locator): Promise<string> => tag.evaluate(({ style }) => style.transform);

/**
 * Where a click sends each of these two, seen from where the view stays as either of them is chosen, and leaves the first one chosen. The view
 * goes to whoever is chosen near its edge, so for two who are far apart it is taken further out first. The second one's spot is clear of what
 * else the first can be told to do as well: a page that stands still goes on showing that over their head.
 */
export async function whereBothWalk(page: Page, first: Mine, second: Mine): Promise<readonly [Spot, Spot]> {
  for (let times = 0; times <= TIMES_FURTHER_OUT; times++) {
    await first.chip.click();
    const firstAt = await headOf(first.tag);
    const place = await placeUnder(first.tag);
    await second.chip.click();
    const secondAt = await headOf(second.tag);
    // Pointed at, the first one has a name tag again.
    await first.chip.hover();
    if ((await placeUnder(first.tag)) === place) {
      await first.chip.click();
      await headOf(first.tag);
      const clear = await uncovered(page, spotsRound(secondAt, page.viewportSize()!));
      await second.chip.click();
      await headOf(second.tag);
      const forSecond = await walksNear(page, secondAt, (spot) => clear.some((free) => between(spot, free) === 0));
      await first.chip.click();
      return [await walksNear(page, firstAt, (spot) => between(spot, forSecond) > WELL_APART), forSecond];
    }
    await turnWheel(page, FURTHER_OUT, 0.5, 0.5);
  }
  throw new Error("The view never holds both fighters");
}
