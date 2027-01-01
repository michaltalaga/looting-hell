import type { Page } from "@playwright/test";
import { brought, building, chooseRaid, funds, hellMap, learnAll, missions, readMission, scene, sendEverybody } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { campIsAt } from "./savedGame.ts";

// A camp that begins with next to nothing, from the day the gate of Hell was taken. What it looks like on its way down the road is looked at in camp3d.spec.ts.
test.use({ draws3d: false });

const [TENT, STALL, FORGE] = ["bonesetters-tent", "fences-stall", "cauldron-forge"];
/** Dice by which the first quick battle of Mad Meg's mob is won, whichever mission it is. */
const FIRST_IS_WON = 7;
const ERRAND = "Get the cauldron";

const plots = (page: Page) => scene(page).locator("[data-plot]");

/** Fights at once and comes home. */
async function fightAndComeHome(page: Page) {
  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  await expect(afterBattle).toContainText("Victory");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
}

test("a band that has only just got to Hell has no camp and no missions, and after a raid somebody turns up who wants something built", async ({ page }) => {
  await startGame(page, undefined, FIRST_IS_WON);
  await campIsAt(page, 0, []);
  await expect(scene(page)).toBeVisible();
  await expect(plots(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Missions", exact: true })).toHaveCount(0);
  await chooseRaid(page);
  await fightAndComeHome(page);
  await expect(plots(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Missions", exact: true })).toBeVisible();
  await expect(await building(page, STALL)).toContainText("Not built");
  await expect((await building(page, STALL)).getByRole("button", { name: /^Build/ })).toBeEnabled();
});

test("what somebody in the camp waits for is told on their card, on the board and on the map, is fetched from a raid, and is built with", async ({ page }) => {
  await startGame(page, undefined, FIRST_IS_WON);
  await campIsAt(page, 0, [TENT, STALL, FORGE], { built: { [STALL]: 1 } });
  const build = (await building(page, FORGE)).getByRole("button", { name: /^Build/ });
  await expect(build).toBeDisabled();
  await expect(build).toHaveAttribute("data-tip", /cauldron/);
  await page.keyboard.press("Escape");

  const kitchens = (await hellMap(page)).locator('[data-district="kitchens"]');
  await expect(kitchens).toHaveAccessibleName(/for the camp/);
  await expect(page.locator(".hell-map-sought")).toHaveCount(1);
  await page.keyboard.press("Escape");

  const known = await readMission(page, ERRAND);
  await expect(known).toContainText("waits for the cauldron");
  await known.getByRole("button", { name: "Take it" }).click();
  await sendEverybody(page);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await learnAll(page);
  await expect(brought(page)).toContainText("cauldron");
  await page.getByRole("button", { name: "Back to camp" }).click();

  // It is no longer looked for, and a forge can be made of it.
  await expect((await missions(page)).locator("[data-mission]").filter({ hasText: ERRAND })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to camp" }).click();
  const before = Number(await funds(page).textContent());
  await (await building(page, FORGE)).getByRole("button", { name: /^Build/ }).click();
  await expect(scene(page).locator(`[data-plot="${FORGE}"].status-built`)).toBeVisible();
  expect(Number(await funds(page).textContent())).toBeLessThan(before);
});
