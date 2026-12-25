import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { KIT_LAYOUT, band, chooseMission, learnFates, lineUp } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";

// What becomes of those who fall in battle. With the tests' seed, the first quick battle fells three of the six who go: the leader dies, two are laid up.

const LAYOUT = { ...KIT_LAYOUT, stylePath: [...KIT_LAYOUT.stylePath, fileURLToPath(new URL("aftermathLayout.css", import.meta.url))] };
const LEADER = "Mother Geertruy";
// Pictures of the fighters are left out: taken in 3D, they differ from one machine to another.
test.use({ draws3d: false });

const afterBattle = (page: Page) => page.getByTestId("after-battle");
/** What stands for a fallen fighter on the screen after the battle: clicked to learn their fate. */
const fallenTag = (page: Page, name: string) => afterBattle(page).locator("button[data-fighter]").filter({ hasText: name });
const fates = (page: Page) => page.getByTestId("fates");
const fallen = (page: Page, name: string) => fates(page).locator("[data-fate]").filter({ hasText: name });

test.beforeEach(async ({ page }) => {
  await startGame(page);
  await chooseMission(page, "Rob the toll-gate");
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect(afterBattle(page)).toHaveAttribute("data-phase", "choosing");
});

test("everybody who fought is shown after the battle, and each fallen fighter's fate only once it is asked for", async ({ page }) => {
  await expect(afterBattle(page).locator("[data-fighter]")).toHaveCount(6);
  await expect(afterBattle(page).locator("button[data-fighter]")).toHaveCount(3);
  await expect(afterBattle(page)).toContainText("3 of 6 fell");
  await expect(afterBattle(page).locator("[data-fate]")).toHaveCount(0);
  await expect(afterBattle(page)).not.toContainText("Dead");
  await expect(page.getByTestId("aftermath-screen")).toHaveCount(0);
  await expect(page).toHaveScreenshot("after-battle.png", LAYOUT);

  await fallenTag(page, "Neel Ladle").click();
  await expect(afterBattle(page)).toHaveAttribute("data-phase", "awaiting");
  await expect(fallenTag(page, "Neel Ladle")).toHaveAttribute("data-fate", "wounded");
  await expect(fallenTag(page, "Neel Ladle")).toContainText("Misses 2 missions");
  await expect(afterBattle(page).locator("[data-fate]")).toHaveCount(1);
  await expect(afterBattle(page).getByRole("button", { name: "Count the loot" })).toHaveCount(0);

  await expect(afterBattle(page)).toHaveAttribute("data-phase", "choosing");
  await fallenTag(page, LEADER).click();
  await expect(fallenTag(page, LEADER)).toHaveAttribute("data-fate", "dead");
  await expect(page.getByTestId("succession")).toHaveCount(0);
  await expect(afterBattle(page)).toHaveAttribute("data-phase", "choosing");
  await afterBattle(page).locator("button[data-fighter]:not([data-fate])").click();
  await expect(afterBattle(page)).toHaveAttribute("data-phase", "known");
  await expect(page.getByTestId("succession")).toContainText("Old Trui takes over as Matriarch");
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("after-battle-known.png", LAYOUT);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page).toHaveScreenshot("after-battle-known-phone.png", LAYOUT);
  await afterBattle(page).getByRole("button", { name: "Count the loot" }).click();
  await expect(fates(page).locator("[data-fate]")).toHaveCount(3);
});

test("each fighter who fell gets a card with their fate; the dead are gone for good and the band goes on under a new leader", async ({ page }) => {
  await learnFates(page);
  await expect(fates(page).getByRole("heading", { name: "3 of 6 fell" })).toBeVisible();
  await expect(fates(page).locator("[data-fate]")).toHaveCount(3);
  await expect(fallen(page, LEADER)).toHaveAttribute("data-fate", "dead");
  await expect(fallen(page, "Neel Ladle")).toHaveAttribute("data-fate", "wounded");
  await expect(fallen(page, "Neel Ladle")).toContainText("Misses 2 missions");
  await expect(page.getByTestId("succession")).toContainText("Old Trui takes over as Matriarch");

  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await saved;
  await expect(await band(page)).toHaveCount(5);
  await expect(page.getByTestId("camp-screen")).not.toContainText(LEADER);
  await expect((await band(page)).filter({ hasText: "Old Trui" })).toContainText("Matriarch");
  await page.reload();
  await expect(await band(page)).toHaveCount(5);

  await chooseMission(page);
  await expect(lineUp(page).filter({ hasText: LEADER })).toHaveCount(0);
  await expect(lineUp(page).filter({ hasText: "Neel Ladle" })).toBeDisabled();
  await expect(lineUp(page).filter({ hasText: "Neel Ladle" })).toContainText("Misses 2 missions");
  await expect(lineUp(page).filter({ hasText: "Old Trui" })).toContainText("Matriarch");
  await expect(lineUp(page).filter({ hasText: "Old Trui" })).toBeEnabled();
});

test("the fates fit a computer's screen and a phone's", async ({ page }) => {
  await learnFates(page);
  await expect(page).toHaveScreenshot("aftermath.png", LAYOUT);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page).toHaveScreenshot("aftermath-phone.png", LAYOUT);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
