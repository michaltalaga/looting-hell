import type { Page } from "@playwright/test";
import { KIT_LAYOUT, chooseMission, lineUp, musterView, setOut, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { startGame } from "./newGame.ts";
import { GLOW, glowOfHell } from "./pictures.ts";

// Picking a team from the band in 3D before the gate of Hell, drawn on the CPU, so it runs with the other heavy 3D specs.

const DRAWN = { timeout: 60_000 };
const SLOW_TEST = 180_000;
/** Small enough to be drawn quickly on a CPU. */
const WINDOW = { width: 960, height: 640 };
/** Whoever has stepped forward is at least this many times as tall as before. */
const NEARER = 1.2;

test.describe.configure({ timeout: SLOW_TEST });
test.use({ viewport: WINDOW });

const fighter = (page: Page, name: string) => lineUp(page).filter({ hasText: name });
/** How tall somebody is on the screen, in pixels. */
const tallness = async (page: Page, name: string) => (await fighter(page, name).boundingBox())?.height ?? Number.NaN;

test("the band stands before the gate, and whoever is clicked steps forward, and back", async ({ page }) => {
  await startGame(page);
  await takeMission(page, "Rob the toll-gate");
  await expect(musterView(page)).toHaveAttribute("data-view", "gate");
  await expect(lineUp(page)).toHaveCount(6);
  await expect(setOut(page)).toBeDisabled();
  const far = await tallness(page, "Old Trui");
  const others = await tallness(page, "Neel Ladle");

  // What sending somebody means is read by pointing at them, all of it in sight.
  await fighter(page, "Old Trui").hover();
  const tip = fighter(page, "Old Trui").getByRole("tooltip");
  await expect(tip).toContainText("Toughness");
  await expect(tip).toBeInViewport(WHOLE);

  await fighter(page, "Old Trui").click();
  await expect(fighter(page, "Old Trui")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("mission-cost")).toHaveText("42 gold");
  await expect(setOut(page)).toBeEnabled();
  await fighter(page, "Mother Geertruy").click();
  await page.mouse.move(0, 0);
  for (const name of ["Old Trui", "Mother Geertruy"]) await expect.poll(() => tallness(page, name), DRAWN).toBeGreaterThan(far * NEARER);
  expect(await tallness(page, "Neel Ladle")).toBeCloseTo(others, 0);
  await expect(page).toHaveScreenshot("team-3d.png", { ...KIT_LAYOUT, ...DRAWN });
  expect(await glowOfHell(page, musterView(page), DRAWN)).toBeGreaterThan(GLOW);

  const near = await tallness(page, "Old Trui");
  await fighter(page, "Old Trui").click();
  await expect(fighter(page, "Old Trui")).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => tallness(page, "Old Trui"), DRAWN).toBeLessThan(near - 2);
});

test("those picked walk off into Hell with nothing over the picture, until a key is pressed, then their battle opens", async ({ page }) => {
  await startGame(page);
  await chooseMission(page, "Rob the toll-gate");
  await expect(musterView(page)).toHaveAttribute("data-state", "ready", DRAWN);
  const seen = page.locator(".muster-stage");
  await setOut(page).click();
  await expect(setOut(page)).toBeHidden();
  await expect(lineUp(page).first()).toBeHidden();
  await expect(page.getByTestId("mission-cost")).toBeHidden();
  await expect(seen).toBeVisible();
  await expect(page.getByTestId("hex-battle")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("battle-opening")).toContainText("Rob the toll-gate", DRAWN);
});
