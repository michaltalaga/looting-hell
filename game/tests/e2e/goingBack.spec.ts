import type { Page } from "@playwright/test";
import { band, building, chooseMission, funds, KIT_LAYOUT } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";

// The way back to earlier moments is offered only on the computer that serves the game, by its own name.
test.use({ draws3d: false, baseURL: async ({ baseURL }, use) => use(baseURL?.replace("127.0.0.1", "localhost")) });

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
