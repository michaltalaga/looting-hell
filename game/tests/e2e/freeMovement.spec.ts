import type { Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { chips, chooseNext, ENEMY_TURN, headUnder, meetTheEnemy, skipOpening, strikeInReach } from "./battlePage.ts";
import { DUEL_WON } from "./dice.ts";
import { expect, test } from "./fixtures.ts";
import { moveVeryFast } from "./optionsTray.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";
import { countPixels, framesDrawn } from "./pictures.ts";

// Fighters who go anywhere, on ground that shows no cells, as the trial battle offers it.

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
/** How far from whoever acts the player sends them, in pixels: to one side and the other, as somebody may stand on one. */
const A_FEW_STEPS = 45;
/** The tag over the player's own fighter. */
const OWN_TAG = "[data-testid=fighter-tag]:not([data-fighter^=rival])";
/** How far below their head somebody's feet are, in pixels. */
const FEET_BELOW_HEAD = 45;
/** Turns the player takes at most until the enemy is within reach. */
const MOST_TURNS = 8;
/** A battlefield with a round house right before the band, and where its roof is in that window as it opens. */
const ROUND_HOUSE = { seed: "seed=3", roof: { x: 490, y: 200 } };

test.describe.configure({ timeout: TEST_IN_3D_MS });
test.use({ viewport: SMALL_WINDOW });

const movements = (page: Page) => page.getByRole("navigation", { name: "How fighters move" });

/** How far whoever acts may still go, in metres, as is told of them. */
async function metresLeft(page: Page): Promise<number> {
  const told = (await chips(page, "acting").locator(".chip-doing").textContent()) ?? "";
  expect(told).toMatch(/^\d+(\.\d)? m left$/);
  return Number.parseFloat(told);
}

const isBlue = (red: number, _green: number, blue: number) => blue > BLUE && blue > red + BLUER;
const isNearlyWhite = (red: number, green: number, blue: number) => Math.min(red, green, blue) > NEARLY_WHITE;

/** How many pixels of the board are of this colour, once the page has drawn what was just done. */
async function pixelsOf(page: Page, wanted: (red: number, green: number, blue: number) => boolean): Promise<number> {
  await framesDrawn(page);
  return countPixels(page, await page.screenshot({ clip: SMALL_BOARD, ...DRAWN }), wanted);
}

test("hexes or free movement are chosen from the page, but where houses fit no hexes", async ({ page }) => {
  await page.goto("/trial?seed=1&place=open-country&fighters=1");
  await skipOpening(page);
  await expect(movements(page).getByRole("link", { name: "Hexes" })).toHaveAttribute("aria-current", "page");
  await movements(page).getByRole("link", { name: "Free movement" }).click();
  await expect(page).toHaveURL(/move=free/);
  await skipOpening(page);
  await expect(movements(page).getByRole("link", { name: "Free movement" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: /^Place/ }).click();
  await page.getByRole("group", { name: "Places" }).getByRole("link", { name: "Crooked hamlet" }).click();
  await expect(page).toHaveURL(/place=crooked-hamlet/);
  await skipOpening(page);
  await expect(page.getByRole("button", { name: /^Place/ })).toContainText("Crooked hamlet");
  await expect(movements(page)).toHaveCount(0);
});

for (const look of ["3d", "pixel-2"]) {
  test(`whoever acts has all the ground they can get to outlined and the way to the mouse drawn, goes anywhere on it, and comes up to whom they strike by themselves (${look})`, async ({ page }) => {
    await page.goto(`/trial?seed=${DUEL_WON}&move=free&fighters=1&mood=bright&look=${look}`);
    await skipOpening(page);
    await moveVeryFast(page);
    await meetTheEnemy(page);
    await expect(page.getByTestId("turn")).toHaveText("Your turn", ENEMY_TURN);
    const unmarked = await pixelsOf(page, isBlue);
    await chooseNext(page);
    await expect.poll(() => pixelsOf(page, isBlue), DRAWN).toBeGreaterThan(unmarked + OUTLINED);

    // To either side of their feet, as the enemy may stand on one.
    const whole = await metresLeft(page);
    const head = headUnder(await atRest(page.locator(OWN_TAG)));
    const without = await pixelsOf(page, isNearlyWhite);
    const spots = [1, -1].map((side) => ({ x: head.x + side * A_FEW_STEPS, y: head.y + FEET_BELOW_HEAD }));
    await expect.poll(async () => {
      const spot = spots.reverse()[0]!;
      await page.mouse.move(spot.x, spot.y);
      return pixelsOf(page, isNearlyWhite);
    }, DRAWN).toBeGreaterThan(without + WAY_SHOWN);
    await page.mouse.click(spots[0]!.x, spots[0]!.y);
    await expect.poll(() => metresLeft(page), ENEMY_TURN).toBeLessThan(whole);
    expect(await metresLeft(page)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "End activation" }).click();

    for (let turn = 0; turn < MOST_TURNS; turn += 1) {
      if (await strikeInReach(page, await chooseNext(page))) return;
      await page.getByRole("button", { name: "End activation" }).click();
    }
    throw new Error("Nobody came within reach");
  });
}

test("a round house is gone into by a click on its roof, which comes off once somebody is inside", async ({ page }) => {
  await page.goto(`/trial?${ROUND_HOUSE.seed}&place=crooked-hamlet&fighters=1&mood=bright`);
  await skipOpening(page);
  const shown = page.getByTestId("storeys").locator('[aria-pressed="true"]');
  await expect(shown).toHaveText("Roofs");
  await page.mouse.click(ROUND_HOUSE.roof.x, ROUND_HOUSE.roof.y);
  await expect(chips(page, "underWay")).toHaveCount(1, DRAWN);
  await expect(chips(page, "waiting")).toHaveCount(1, ENEMY_TURN);
  await expect(shown).toHaveText("Ground");
  await expect(page.getByTestId("find-sign").first()).toBeVisible();
});
