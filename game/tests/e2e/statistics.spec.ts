import type { Page } from "@playwright/test";
import { building, chooseMission, hire, KIT_LAYOUT, learnAll } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { isSave, startGame } from "./newGame.ts";
import { noteBlows } from "./notedBlows.ts";
import { openOptions } from "./optionsTray.ts";

test.use({ draws3d: false });

const MISSION = "Plunder the sunken farm";

const statistics = (page: Page) => page.getByTestId("statistics");
const tally = (page: Page, label: string) => statistics(page).locator(".tally").filter({ hasText: label }).locator(".tally-value");

/** The sheet they are on. */
const sheet = (page: Page) => statistics(page).locator(".large-sheet");

/** Opens the whole campaign's statistics from the options. */
async function openStatistics(page: Page) {
  await (await openOptions(page)).getByRole("button", { name: "Show statistics" }).click();
  await expect(statistics(page).getByRole("region", { name: "The whole campaign" })).toBeVisible();
}

/** Opens the statistics of the battle just told of, from its details. */
async function openBattleStatistics(page: Page) {
  const afterBattle = await learnAll(page);
  await afterBattle.getByRole("button", { name: "Details" }).click();
  await page.getByRole("button", { name: "Statistics of this battle" }).click();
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
  await hire(page, "Rioter");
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
  await expect(statistics(page).getByRole("region", { name: "Whom you fought" })).toContainText("Horned warden");
  await expect(statistics(page).getByRole("navigation"), "no other battle is told of here").toHaveCount(0);
  await expect(page).toHaveScreenshot("battle.png", { ...KIT_LAYOUT, mask: [tally(page, "Played")] });
  // Back to the details, and from them to the screen.
  await page.keyboard.press("Escape");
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
  await expect(statistics(page).getByRole("region", { name: "Whom you fought" })).toBeVisible();
});

test("the statistics lie in the middle of the window, and stay as large whatever is chosen", async ({ page }) => {
  await startGame(page);
  await noteBlows(page);
  await chooseMission(page, MISSION);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await learnAll(page);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await openStatistics(page);
  await expect(sheet(page)).toBeInViewport(WHOLE);
  const opened = await sheet(page).boundingBox();
  const window = page.viewportSize();
  if (!opened || !window) throw new Error("The sheet isn't shown");
  expect(opened.x + opened.width / 2).toBeCloseTo(window.width / 2, 0);
  expect(opened.y + opened.height / 2).toBeCloseTo(window.height / 2, 0);
  await statistics(page).getByText("Gold in and out").click();
  expect(await sheet(page).boundingBox()).toEqual(opened);
  // A click on the bare paper leaves the keys with the sheet, so Escape reaches nothing under it.
  await tally(page, "Played").click();
  await expect(statistics(page)).toBeFocused();
  await statistics(page).getByRole("button", { name: MISSION }).click();
  await expect(statistics(page).getByRole("region", { name: MISSION })).toBeVisible();
  expect(await sheet(page).boundingBox()).toEqual(opened);
});

test("a quick battle's statistics say who fought and that nobody counted the blows", async ({ page }) => {
  await startGame(page);
  await chooseMission(page, MISSION);
  await page.getByRole("button", { name: "Quick battle" }).click();
  await openBattleStatistics(page);
  await expect(statistics(page)).toContainText("Nobody counted the blows");
  await expect(statistics(page).locator(".deeds > li")).toHaveCount(6);
  await expect(statistics(page).locator(".deeds-bar")).toHaveCount(0);
  await expect(page).toHaveScreenshot("quick-battle.png", KIT_LAYOUT);
});
