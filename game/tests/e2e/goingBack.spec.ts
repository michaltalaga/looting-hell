import type { Page } from "@playwright/test";
import { band, building, chooseMission, funds, KIT_LAYOUT, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, OWN_COMPUTER, startGame } from "./newGame.ts";

test.use({ draws3d: false, ...OWN_COMPUTER });

const history = (page: Page) => page.getByTestId("history");
const tray = (page: Page) => history(page).getByRole("group", { name: "Go back" });

/** Opens the way back, unless it is open already. */
async function openHistory(page: Page) {
  if (!(await tray(page).isVisible())) await history(page).getByRole("button", { name: "Go back", exact: true }).click();
  await expect(tray(page)).toBeVisible();
  return tray(page);
}

test("a moment saved under a name is gone back to as often as wanted, even after a mission and a reload", async ({ page }) => {
  await startGame(page);
  await expect(await band(page)).toHaveCount(6);
  await (await openHistory(page)).getByLabel("Name of this moment").fill("All six, unhurt");
  await tray(page).getByRole("button", { name: "Save this moment" }).click();
  await expect(tray(page).getByText("All six, unhurt")).toBeVisible();
  await page.keyboard.press("Escape");

  await (await building(page, "gaping-jaw")).getByRole("button", { name: /160 gold/ }).click();
  await expect(funds(page)).toContainText("340 gold");
  await chooseMission(page);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect(page.getByTestId("aftermath-screen")).toBeVisible();
  await (await openHistory(page)).getByText("Every step so far").click();
  await expect(page).toHaveScreenshot("history-open.png", { ...KIT_LAYOUT, mask: [tray(page).locator(".muted.small")] });
  await page.keyboard.press("Escape");
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await saved;

  for (let time = 0; time < 2; time += 1) {
    await page.reload();
    await (await openHistory(page)).getByRole("button", { name: "Go back: All six, unhurt" }).click();
    await expect(tray(page)).toBeHidden();
    await expect(funds(page)).toContainText("500 gold");
    await expect(await band(page)).toHaveCount(6);
  }
});

/** Fights a mission at once with whoever is picked, and comes home; resolves once that is saved. */
async function quickBattle(page: Page) {
  await page.getByRole("button", { name: "Quick battle" }).click();
  await expect(page.getByTestId("aftermath-screen")).toBeVisible();
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await saved;
}

test("with nothing saved, the player goes back to before the last battle, the one before it and the beginning", async ({ page }) => {
  await startGame(page);
  await chooseMission(page);
  const team = page.getByTestId("muster-screen").locator('.line-up-card[aria-pressed="true"]');
  const first = await team.count();
  await quickBattle(page);
  const gold = /\d+ gold/.exec(await funds(page).innerText())?.[0] ?? "no gold shown";
  await takeMission(page);
  await quickBattle(page);
  await page.reload();

  const battles = (await openHistory(page)).locator(".history-battles").getByRole("button", { name: /^Go back: Before / });
  await expect(battles).toHaveCount(2);
  await battles.first().click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toContainText(gold);
  await openHistory(page);
  await battles.last().click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toContainText("500 gold");
  await expect(team).toHaveCount(first);

  await (await openHistory(page)).locator(".history-battles").getByRole("button", { name: "Go back: The beginning" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await expect(await band(page)).toHaveCount(6);
});
