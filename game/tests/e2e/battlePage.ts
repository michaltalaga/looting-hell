import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { expect } from "./fixtures.ts";
import { framesDrawn } from "./pictures.ts";

// What the battle's browser tests share.

/** How long the board and its fighters may take to show: drawn on the CPU, as in CI, a board takes seconds. */
export const DRAWN = { timeout: 90_000 };

/** How long a stretch of the way may take a band to walk, drawn at a couple of frames a second. */
const WALKED = { timeout: 120_000 };
/** How long a click may take whose button may just have gone. */
const QUICKLY = { timeout: 5_000 };
/** How many stretches a band walks at most until it is noticed: up the field, and to its sides. */
const MOST_STRETCHES = 12;
/** Where in the window each stretch leads, as shares of its width, and of its height from the top, where the bars end; whoever walks has to be at least so far down it to have a way ahead of them. */
const STRETCH_ASIDE = [0.6, 0.8, 0.45];
const STRETCH_UP = 0.25;
const ROOM_AHEAD = 0.6;
/** Where the board is taken hold of to drag it down, as shares of the window. */
const GRIP = { across: 0.6, down: 0.25 };

/** How a battle's screenshots are compared: by layout only, with the 3D board, the letters and the UI kit's pictures left out. Drawn on the CPU, taking one takes seconds. */
export const LAYOUT_ONLY = comparedIn("kitPieces.css", "layoutOnly.css");
/** The same once a fight has begun, without what its course leaves on the screen. */
export const FIGHT_LAYOUT_ONLY = comparedIn("kitPieces.css", "layoutOnly.css", "fightLayout.css");

function comparedIn(...styles: string[]) {
  return { threshold: 0.6, stylePath: styles.map((file) => fileURLToPath(new URL(file, import.meta.url))), timeout: 60_000 };
}

/** Waits for a battle that is opening to be ready, skipping its splash by a key as a player may, which leaves the panels and the board to the player. */
export async function skipOpening(page: Page): Promise<Locator> {
  const battle = page.getByTestId("hex-battle");
  await battle.waitFor(DRAWN);
  await page.keyboard.press("Escape");
  await expect(battle).toHaveAttribute("data-opening", "over", DRAWN);
  await expect(page.getByTestId("battle-opening")).toHaveCount(0, DRAWN);
  await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
  return battle;
}

/** Waits until everybody who fights, the enemies not yet seen too, is ready to be shown: the battle has nothing left to load then. */
export async function everybodyReady(page: Page, timeout = DRAWN.timeout): Promise<void> {
  await page.getByTestId("hex-battle").and(page.locator('[data-state="ready"]:not([data-expecting])')).waitFor({ timeout });
}

/** The player's fighters who stand like this, such as those who still wait to act, as the panel shows them. */
export const chips = (page: Page, standing: string): Locator => page.locator(`.tactics-chip.standing-${standing}`);

/** Those of the player's fighters who go where the next click sends them. */
export const picked = (page: Page): Locator => page.locator('.tactics-chip[aria-pressed="true"]');

const isWalking = async (page: Page) => (await page.getByTestId("hex-battle").getAttribute("data-phase")) === "walking";

/** Waits until everybody of the band has got to where they were sent, or a fight has begun on the way. */
const bandHasStopped = (page: Page) => expect.poll(async () => !(await isWalking(page)) || (await chips(page, "underWay").count()) === 0, WALKED).toBe(true);

/** Drags the board down until whoever has this tag is far enough down the picture to have a way ahead of them. */
async function lookAhead(page: Page, tag: Locator): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const down = height * ROOM_AHEAD - (await atRest(tag)).y;
  if (down <= 0) return;
  await page.mouse.move(width * GRIP.across, height * GRIP.down);
  await page.mouse.down();
  await page.mouse.move(width * GRIP.across, height * GRIP.down + down, { steps: 5 });
  await page.mouse.up();
  await framesDrawn(page);
}

/** Walks the whole band up the field, a stretch at a time, until a guard notices somebody and the fight begins. */
export async function meetTheEnemy(page: Page): Promise<void> {
  const battle = page.getByTestId("hex-battle");
  const { width, height } = page.viewportSize()!;
  // Somebody still on their way may be noticed at any moment, and the fight takes away the tag that is looked at below.
  await bandHasStopped(page);
  for (let stretch = 0; stretch < MOST_STRETCHES && (await isWalking(page)); stretch += 1) {
    await page.locator(".tactics-chip").first().click();
    const tag = page.getByTestId("fighter-tag");
    await expect.poll(async () => (await isWalking(page)) && (await tag.count()) !== 1, DRAWN).toBe(false);
    if (await isWalking(page)) await lookAhead(page, tag.first());
    // A fight may begin before any of these clicks, and takes what they are on away.
    await page.getByRole("button", { name: "Pick all" }).click(QUICKLY).catch(() => {});
    if (await isWalking(page)) await page.mouse.click(width * STRETCH_ASIDE[stretch % STRETCH_ASIDE.length]!, height * STRETCH_UP);
    await bandHasStopped(page);
  }
  await expect(battle).toHaveAttribute("data-phase", "fighting");
}
