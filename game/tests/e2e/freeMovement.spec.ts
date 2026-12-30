import type { Page } from "@playwright/test";
import { chips, chooseNext, ENEMY_TURN, meetTheEnemy, skipOpening, strikeInReach, toldOfActing } from "./battlePage.ts";
import { expect, test } from "./fixtures.ts";
import { moveVeryFast } from "./optionsTray.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { countPixels, framesDrawn } from "./pictures.ts";
import { type Spot, whereToWalk } from "./whereToWalk.ts";

// Fighters who go anywhere, on ground that shows no cells.

/** A window with few pixels to draw, and the part of it where only the board shows. */
const SMALL_WINDOW = { width: 960, height: 540 };
const SMALL_BOARD = { x: 290, y: 120, width: 670, height: 330 };
/** How much bluer than red a pixel of the line round all that can be walked to is at least, and how blue, from 0 to 255; and how many of them the line has at least in that window. */
const BLUER = 60;
const BLUE = 150;
const OUTLINED = 150;
/** How nearly white the line to the mouse is, and how many pixels more it has at least. */
const NEARLY_WHITE = 215;
const WAY_SHOWN = 25;
/** How strong the yellow is of the line round all that weapons reach; how far round where whoever acts would stop it is looked for, in pixels, for weapons that strike by hand; and how many of its pixels show there at least. */
const YELLOW = { red: 200, green: 175, overBlue: 50 };
const ROUND_THEM = { x: 90, y: 60 };
const REACH_SHOWN = 40;
/** A spot of the window with nothing of the board under it. */
const OFF_THE_BOARD = { x: 200, y: 20 };
/** How far from whoever acts the player sends them at least, in pixels: further where nothing of a shorter way shows, as behind a cottage. */
const A_FEW_STEPS = [110, 150, 190];
/** The tag over the player's own fighter. */
const OWN_TAG = "[data-testid=fighter-tag]:not([data-fighter^=rival])";
/** The action points whoever acts has left, as is told of them. */
const POINTS_LEFT = /^\d+ of \d+ action points$/;
/** Turns the player takes at most until the enemy is within reach. */
const MOST_TURNS = 8;
/** A battlefield on which the two meet in the open, where no wall hides a line on the ground. */
const IN_THE_OPEN = "seed=35";
/** A battlefield with a round house right before the band, how the ground is dragged to have it in the middle of that window, and where its roof is then. */
const ROUND_HOUSE = { seed: "seed=3", from: { x: 340, y: 270 }, to: { x: 340, y: 440 }, roof: { x: 650, y: 170 } };

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: SMALL_WINDOW });

const movements = (page: Page) => page.getByRole("navigation", { name: "How fighters move" });

const isBlue = (red: number, _green: number, blue: number) => blue > BLUE && blue > red + BLUER;
const isNearlyWhite = (red: number, green: number, blue: number) => Math.min(red, green, blue) > NEARLY_WHITE;

const isYellow = (red: number, green: number, blue: number) => red > YELLOW.red && green > YELLOW.green && red > blue + YELLOW.overBlue;

/** How many pixels of the board, or of a part of it, are of this colour, without the panels and names over it, once the page has drawn what was just done. */
async function pixelsOf(page: Page, wanted: (red: number, green: number, blue: number) => boolean, clip = SMALL_BOARD): Promise<number> {
  await framesDrawn(page);
  return countPixels(page, await page.screenshot({ clip, style: "body { visibility: hidden } canvas { visibility: visible }", ...DRAWN }), wanted);
}

/** Has the mouse on a spot where whoever acts can go, with the way there to be seen. */
async function pointWhereToGo(page: Page): Promise<Spot> {
  const without = await pixelsOf(page, isNearlyWhite);
  for (const away of A_FEW_STEPS) {
    const spot = await whereToWalk(page, page.locator(OWN_TAG), away);
    await page.mouse.move(spot.x, spot.y);
    if ((await pixelsOf(page, isNearlyWhite)) > without + WAY_SHOWN) return spot;
  }
  throw new Error("The way to the mouse shows nowhere");
}

/** Expects a line round what the weapons of whoever acts reach from this spot while the mouse is there, and none there while it is elsewhere. */
async function expectReachShown(page: Page, spot: Spot): Promise<void> {
  const round = { x: Math.max(0, spot.x - ROUND_THEM.x), y: Math.max(0, spot.y - ROUND_THEM.y), width: 2 * ROUND_THEM.x, height: 2 * ROUND_THEM.y };
  await page.mouse.move(OFF_THE_BOARD.x, OFF_THE_BOARD.y);
  const without = await pixelsOf(page, isYellow, round);
  await page.mouse.move(spot.x, spot.y);
  await expect.poll(() => pixelsOf(page, isYellow, round), DRAWN).toBeGreaterThan(without + REACH_SHOWN);
}

test("fighters move freely, or on hexes where that is chosen from the page, but where houses fit none", async ({ page }) => {
  const chosen = (name: string) => expect(movements(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
  await page.goto("/trial?seed=1&place=open-country&fighters=1");
  await skipOpening(page);
  await chosen("Free");
  await movements(page).getByRole("link", { name: "Hexes" }).click();
  await expect(page).toHaveURL(/move=hexes/);
  await skipOpening(page);
  await chosen("Hexes");
  await page.getByRole("button", { name: /^Place/ }).click();
  await page.getByRole("group", { name: "Places" }).getByRole("link", { name: "Crooked hamlet" }).click();
  await expect(page).toHaveURL(/place=crooked-hamlet/);
  await skipOpening(page);
  await expect(page.getByRole("button", { name: /^Place/ })).toContainText("Crooked hamlet");
  await expect(movements(page)).toHaveCount(0);
});

for (const look of ["3d", "pixel-2"]) {
  test(`whoever acts has all the ground they can get to outlined, the way to the mouse drawn and what their weapons reach from there, is let go of by Escape, goes anywhere on it, and comes up to whom they strike by themselves (${look})`, async ({ page }) => {
    await page.goto(`/trial?${IN_THE_OPEN}&fighters=1&mood=bright&look=${look}`);
    await skipOpening(page);
    await moveVeryFast(page);
    await meetTheEnemy(page);
    await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
    const unmarked = await pixelsOf(page, isBlue);
    await chooseNext(page);
    await expect.poll(() => pixelsOf(page, isBlue), DRAWN).toBeGreaterThan(unmarked + OUTLINED);
    // Let go of before they have done anything, they may be chosen again.
    await page.keyboard.press("Escape");
    await expect(chips(page, "acting")).toHaveCount(0);
    await expect.poll(() => pixelsOf(page, isBlue), DRAWN).toBeLessThan(unmarked + OUTLINED);
    await chooseNext(page);

    const whole = await toldOfActing(page);
    expect(whole).toMatch(POINTS_LEFT);
    const points = page.locator(OWN_TAG).getByTestId("points-left");
    await expect(points).toHaveAttribute("aria-label", whole);
    const spot = await pointWhereToGo(page);
    // What the click would take is marked over their head and said at the mouse, with whether they could still strike.
    await expect(points).not.toHaveAttribute("data-spends", "0");
    await expect(page.getByTestId("way-leaves")).toHaveText(/strike/);
    await expectReachShown(page, spot);
    await page.mouse.click(spot.x, spot.y);
    await expect.poll(() => toldOfActing(page), ENEMY_TURN).not.toBe(whole);
    await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
    // Whoever has gone all they could, as on a long way round something, is done by that.
    const left = await toldOfActing(page);
    if (left) {
      expect(left).toMatch(POINTS_LEFT);
      expect(Number.parseFloat(left)).toBeLessThan(Number.parseFloat(whole));
      await expect(points).toHaveAttribute("aria-label", left);
      await page.getByRole("button", { name: "End activation" }).click();
    }

    for (let turn = 0; turn < MOST_TURNS; turn += 1) {
      if (await strikeInReach(page, await chooseNext(page))) return;
      await page.getByRole("button", { name: "End activation" }).click();
    }
    throw new Error("Nobody came within reach");
  });
}

test("a round house is gone into by a click on its roof, and seen from inside then", async ({ page }) => {
  await page.goto(`/trial?${ROUND_HOUSE.seed}&place=crooked-hamlet&fighters=1&mood=bright`);
  await skipOpening(page);
  const shown = page.getByTestId("storeys").locator('[aria-pressed="true"]');
  await expect(shown).toHaveText("Roofs");
  const { from, to, roof } = ROUND_HOUSE;
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  await framesDrawn(page);
  await page.mouse.click(roof.x, roof.y);
  await expect(chips(page, "underWay")).toHaveCount(1, DRAWN);
  const back = chips(page, "waiting");
  await expect(back).toHaveCount(1, ENEMY_TURN);
  // The view goes to whoever is asked for, and to the floor of the house they are in.
  await back.dblclick();
  await expect(shown).toHaveText("Ground");
  await expect(page.getByTestId("find-sign").first()).toBeVisible();
});
