import { KIT_LAYOUT, band, building, funds, scene } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";

// The 3D camp draws its buildings' models on the CPU, so it runs with the other heavy 3D specs, one at a time.

test.beforeEach(async ({ page }) => {
  await startGame(page);
});

test("the camp is drawn in 3D at a click, and stays so after a reload", async ({ page }) => {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d");
  await expect(scene(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await expect(scene(page).locator("canvas")).toBeVisible();
  await expect(scene(page).locator("[data-plot]")).toHaveCount(6);
  await expect(band(page)).toHaveCount(6);
  await (await building(page, "gaping-jaw")).getByRole("button", { name: "Build · 40 gold" }).click();
  await expect(funds(page)).toContainText("80 gold");
  // Building redraws the building's model: the picture holds still only once it has loaded again.
  await expect(scene(page)).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await page.keyboard.press("Escape");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("camp-3d.png", KIT_LAYOUT);
  await page.reload();
  await expect(scene(page)).toHaveAttribute("data-scene", "3d");
  await page.getByRole("button", { name: "Painted", exact: true }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "painted");
});
