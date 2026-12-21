import { KIT_LAYOUT, band, building, funds, scene } from "./campPage.ts";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";

// The 3D camp draws its buildings' models on the CPU, so it runs with the other heavy 3D specs, one at a time.

/** How long the camp may take to load its models and draw, on a CPU: CI's took over 30 s for the whole test. */
const LOADED = { timeout: 60_000 };
/** A screenshot waits for two frames alike, and a frame drawn on the CPU takes a while. */
const DRAWN = { timeout: 60_000 };
const SLOW_TEST = 180_000;
/** How far one drag moves the mouse across the camp, in pixels, and how long the camp may take to turn far enough. */
const DRAG = 300;
const TURNED = { timeout: 90_000 };

test.describe.configure({ timeout: SLOW_TEST });

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

/** How far across the screen a building's name plate stands, in pixels. */
async function plateAcross(page: Page, id: string): Promise<number> {
  const plate = await scene(page).locator(`[data-plot="${id}"]`).boundingBox();
  return plate ? plate.x + plate.width / 2 : Number.NaN;
}

/** Drags the camp sideways from the fire in its middle, where no plate or figure stands over it. */
async function dragAcross(page: Page): Promise<void> {
  const canvas = await scene(page).locator("canvas").boundingBox();
  if (!canvas) throw new Error("The camp has no canvas");
  const middle = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x - DRAG, middle.y, { steps: 10 });
  await page.mouse.up();
}

test("the camp is drawn in 3D at a click, and stays so after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d", LOADED);
  await expect(scene(page)).toHaveAttribute("data-state", "ready", LOADED);
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(band(page)).toHaveCount(6);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 160 gold" }).click();
  await expect(funds(page)).toContainText("340 gold");
  // Building redraws the building's model: the picture holds still only once it has loaded again.
  await expect(scene(page)).toHaveAttribute("data-state", "ready", LOADED);
  await page.keyboard.press("Escape");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-3d.png", { ...KIT_LAYOUT, ...DRAWN });
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d", LOADED);
  await page.getByRole("button", { name: "Painted", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "painted", LOADED);
});

test("the 3D camp turns all the way round as the player drags it", async ({ page }) => {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-state", "ready", LOADED);
  expect(await plateAcross(page, "gaping-jaw")).toBeLessThan(await plateAcross(page, "reliquary"));
  // Turned more than a quarter of the way round, the building on the left comes round to the right of the one on the right.
  await expect(async () => {
    await dragAcross(page);
    expect(await plateAcross(page, "gaping-jaw")).toBeGreaterThan(await plateAcross(page, "reliquary"));
  }).toPass(TURNED);
});
