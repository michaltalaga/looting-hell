import { KIT_LAYOUT, funds, scene } from "./campPage.ts";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";

// The 3D camp draws its models on the CPU, so it runs with the other heavy 3D specs, one at a time.

/** How long the camp may take to load its models and draw, on a CPU. */
const LOADED = { timeout: 90_000 };
/** A screenshot waits for two frames alike, and a frame drawn on the CPU takes a while. */
const DRAWN = { timeout: 60_000 };
const SLOW_TEST = 180_000;
/** Small enough to be drawn quickly on a CPU, wide enough for a card beside the camp. */
const WINDOW = { width: 960, height: 640 };
/** How long the camera may take to walk where the player sends it, at a few frames a second. */
const WALKED = { timeout: 60_000 };
/** How far one drag moves the mouse down the camp, and one push of the wheel, in pixels. */
const DRAG = 250;
const PUSH = 400;
/** A spot on the road with nobody on it. */
const BARE = { x: 480, y: 420 };
/** How far a building's plate must have moved on the screen for the player to have walked on, in pixels. */
const WALKED_ON = 60;

test.describe.configure({ timeout: SLOW_TEST });
test.use({ viewport: WINDOW });

const plate = (page: Page, id: string) => scene(page).locator(`[data-plot="${id}"]`);

async function openCamp(page: Page, warband?: string): Promise<void> {
  await startGame(page, warband, "camp");
  await expect(scene(page)).toHaveAttribute("data-scene", "camp", LOADED);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", LOADED);
}

/** How far down the screen a building's plate stands, in pixels: it moves as the player walks. */
async function plateDown(page: Page, id: string): Promise<number> {
  const box = await plate(page, id).boundingBox();
  return box ? box.y : Number.NaN;
}

test("the camp opens on its road, where every building and every fighter can be clicked, and stays so after a reload", async ({ page }) => {
  await openCamp(page);
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  const fighters = scene(page).locator("[data-fighter]");
  await expect(fighters).toHaveCount(6);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-3d.png", { ...KIT_LAYOUT, ...DRAWN });

  // Nobody stands so that another can't be clicked.
  const hidden = await fighters.evaluateAll((all) =>
    all.filter((fighter) => {
      const { x, y, width, height } = fighter.getBoundingClientRect();
      return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("button") !== fighter;
    }).map((fighter) => fighter.getAttribute("aria-label"))
  );
  expect(hidden).toEqual([]);
  await fighters.last().click();
  await expect(fighters.last()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-fighter-card]")).toHaveAttribute("data-fighter-card", (await fighters.last().getAttribute("data-fighter")) ?? "");
  await plate(page, "gaping-jaw").click();
  await page.getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toContainText("340 gold");
  // The tavern built stands there once its model has loaded.
  await expect(scene(page)).toHaveAttribute("data-state", "ready", LOADED);
  await expect(plate(page, "gaping-jaw")).toHaveClass(/status-built/);

  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "camp", LOADED);
});

test("the player walks up the road to the gate by wheel, and back by dragging", async ({ page }) => {
  await openCamp(page);
  const start = await plateDown(page, "gaping-jaw");
  const away = async () => Math.abs((await plateDown(page, "gaping-jaw")) - start);
  await page.mouse.move(BARE.x, BARE.y);
  await page.mouse.wheel(0, -PUSH);
  await expect.poll(away, WALKED).toBeGreaterThan(WALKED_ON);
  const walked = await away();
  await page.mouse.down();
  await page.mouse.move(BARE.x, BARE.y - DRAG, { steps: 10 });
  await page.mouse.up();
  await expect.poll(away, WALKED).toBeLessThan(walked);
});

test("the player walks up to the board where the band gathers, reads the missions there, and walks back", async ({ page }) => {
  await openCamp(page, "Landsknecht company");
  const board = page.getByTestId("board-screen");
  const start = await plateDown(page, "bell-of-alarms");
  await scene(page).getByRole("button", { name: "Mission board" }).click();
  await expect(board).toHaveAttribute("data-reading", "there", WALKED);
  await expect(board.locator("[data-mission]")).toHaveCount(4);
  // The camp is still there behind the sheets, without its own buttons.
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]").first()).toBeHidden();
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("missions-3d.png", { ...KIT_LAYOUT, ...DRAWN });

  // Whoever thinks better of a mission is before the board again at once.
  await board.getByRole("button", { name: "Choose who goes" }).first().click();
  await page.getByRole("button", { name: "Other missions" }).click();
  await expect(board).toHaveAttribute("data-reading", "there", WALKED);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(board).toBeHidden();
  await expect.poll(async () => Math.abs((await plateDown(page, "bell-of-alarms")) - start), WALKED).toBeLessThan(1);
});
