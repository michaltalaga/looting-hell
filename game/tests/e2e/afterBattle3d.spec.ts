import type { Page } from "@playwright/test";
import { KIT_LAYOUT, chooseMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { countPixels } from "./pictures.ts";

// Everybody in 3D before the gate of Hell once a battle is over, drawn on the CPU, so it runs with the other heavy 3D specs.
// With the tests' seed, the first quick battle fells three of the six who go: the leader dies, two are laid up.

/** How long the gate and everybody's figures may take to load and be drawn, on a CPU. */
const LOADED = { timeout: 90_000 };
const DRAWN = { timeout: 60_000 };
const SLOW_TEST = 180_000;
/** Small enough to be drawn quickly on a CPU. */
const WINDOW = { width: 960, height: 640 };
/** Somebody who sits up is at least this many times as tall as lying. */
const SAT_UP = 1.5;
/** So many pixels at least are the colour of the gate's fire. */
const FIRE = 500;

test.describe.configure({ timeout: SLOW_TEST });
test.use({ viewport: WINDOW });

const fallen = (page: Page, name: string) => page.getByTestId("after-battle").locator("button[data-fighter]").filter({ hasText: name });
/** How tall somebody is on the screen, in pixels. */
const tallness = async (page: Page, name: string) => (await fallen(page, name).boundingBox())?.height ?? Number.NaN;

test("after a battle the fallen lie before the gate, and a click on one shows whether they get up", async ({ page }) => {
  await startGame(page);
  await chooseMission(page, "Rob the toll-gate");
  await page.getByRole("button", { name: "Quick battle" }).click();
  const screen = page.getByTestId("after-battle");
  await expect(screen.locator('[data-view="gate"]')).toHaveAttribute("data-state", "ready", LOADED);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await expect(screen.locator("[data-fighter]")).toHaveCount(6);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-3d.png", { ...KIT_LAYOUT, ...DRAWN });
  const picture = await screen.locator("canvas").screenshot({ style: ".camp-overlay { visibility: hidden }", ...DRAWN });
  expect(await countPixels(page, picture, (red, green, blue) => red > 150 && green > 50 && green < red * 0.75 && blue < green * 0.7)).toBeGreaterThan(FIRE);

  const lying = { leader: await tallness(page, "Mother Geertruy"), wounded: await tallness(page, "Neel Ladle") };
  await fallen(page, "Neel Ladle").click();
  await expect(fallen(page, "Neel Ladle")).toHaveAttribute("data-fate", "wounded", DRAWN);
  await expect(screen).toHaveAttribute("data-phase", "choosing", DRAWN);
  await fallen(page, "Mother Geertruy").click();
  await expect(fallen(page, "Mother Geertruy")).toHaveAttribute("data-fate", "dead", DRAWN);
  await screen.getByRole("button", { name: "Tell me all of them" }).click();
  // Everybody is seen again as from the start: the wounded one sits up, the dead one lies where they lay.
  await expect.poll(() => tallness(page, "Neel Ladle"), DRAWN).toBeGreaterThan(lying.wounded * SAT_UP);
  await expect.poll(async () => Math.abs((await tallness(page, "Mother Geertruy")) - lying.leader), DRAWN).toBeLessThan(2);
  await screen.getByRole("button", { name: "Count the loot" }).click();
  await expect(page.getByTestId("aftermath-screen")).toBeVisible();
});
