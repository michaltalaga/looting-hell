import type { Page } from "@playwright/test";
import { building, chooseMission, hires, KIT_LAYOUT, learnAll } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";
import { noteBlows } from "./notedBlows.ts";
import { openOptions } from "./optionsTray.ts";

test.use({ draws3d: false });

const MISSION = "Break into the counting house";

const statistics = (page: Page) => page.getByTestId("statistics");
const tally = (page: Page, label: string) => statistics(page).locator(".tally").filter({ hasText: label }).locator(".tally-value");

/** Opens the whole campaign's statistics from the options. */
async function openStatistics(page: Page) {
  await (await openOptions(page)).getByRole("button", { name: "Show statistics" }).click();
  await expect(statistics(page).getByRole("region", { name: "The whole campaign" })).toBeVisible();
}

/** Opens the statistics of the battle just told of, from its details. */
async function openBattleStatistics(page: Page) {
  const afterBattle = await learnAll(page);
  await afterBattle.getByRole("button", { name: "Details" }).click();
  await afterBattle.getByRole("button", { name: "Statistics of this battle" }).click();
}

test("the options show what the campaign comes to: what was bought, for how much, and every battle", async ({ page }) => {
  await startGame(page);
  await openStatistics(page);
  await expect(tally(page, "Bought")).toHaveText("0");
  await expect(statistics(page)).toContainText("No battles yet");
  await page.keyboard.press("Escape");
  await expect(statistics(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Options" })).toBeFocused();

  await (await building(page, "gaping-jaw")).getByRole("button", { name: /160 gold/ }).click();
  await (await hires(page)).getByRole("button", { name: /Hire a rioter/ }).click();
  await openStatistics(page);
  await expect(tally(page, "Bought")).toHaveText("2");
  const bought = statistics(page).locator(".sums").first();
  await expect(bought).toContainText("Rioter ×1");
  await expect(bought).toContainText("The Gaping Jaw ×1");
  await expect(bought).toContainText("160 gold");
  await statistics(page).getByText("Gold in and out").click();
  await expect(bought).toBeHidden();
  await expect(statistics(page).getByText("−160")).toBeVisible();
  await statistics(page).getByRole("button", { name: "Close" }).click();
  await expect(statistics(page)).toBeHidden();
});

test("a battle's statistics, right after it and later, say who dealt the most damage", async ({ page }) => {
  await startGame(page);
  await noteBlows(page);
  await chooseMission(page, MISSION);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await openBattleStatistics(page);
  await expect(statistics(page).getByRole("region", { name: MISSION })).toBeVisible();
  // Six fighters strike six times down to once, three attacks a strike, two of them hits, for seven damage.
  await expect(tally(page, "Attacks")).toHaveText("63");
  await expect(tally(page, "Damage dealt")).toHaveText("147");
  await expect(statistics(page).getByTestId("champion")).toContainText("42 damage");
  await expect(statistics(page).locator(".deeds > li")).toHaveCount(6);
  await expect(page).toHaveScreenshot("battle.png", { ...KIT_LAYOUT, mask: [tally(page, "Played")] });
  await page.keyboard.press("Escape");
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await saved;

  await page.reload();
  await openStatistics(page);
  await expect(tally(page, "Damage dealt")).toHaveText("147");
  await expect(page).toHaveScreenshot("campaign.png", { ...KIT_LAYOUT, mask: [tally(page, "Played")] });
  await statistics(page).getByRole("button", { name: MISSION }).click();
  await expect(statistics(page).getByRole("region", { name: MISSION })).toBeVisible();
});

test("a quick battle's statistics say that nobody saw who did what", async ({ page }) => {
  await startGame(page);
  await chooseMission(page, MISSION);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await openBattleStatistics(page);
  await expect(statistics(page)).toContainText("A quick battle");
  await expect(statistics(page).locator(".deeds")).toHaveCount(0);
});
