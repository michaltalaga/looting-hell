import type { Page } from "@playwright/test";
import { chips, LAYOUT_ONLY, skipOpening } from "./battlePage.ts";
import { band, learnAll } from "./campPage.ts";
import { SEED } from "./dice.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { noteBattles } from "./keptBattles.ts";
import { OWN_COMPUTER } from "./newGame.ts";
import { openOptions } from "./optionsTray.ts";
import { DRAWN, TEST_IN_3D_MS } from "./patience.ts";

/** The window the test draws in: a small one is drawn faster. */
const SMALL_WINDOW = { width: 960, height: 640 };
const THE_PLACE = "The gate of Hell";
/** What the player has to be told, as guards who look away from them would seem a fault of the game otherwise, and so that they choose where everybody stands before they strike the gate. */
const WHAT_TO_EXPECT = /so that nobody walks out, and they look the other way.*brings more of them out/;

test.use({ ...OWN_COMPUTER, viewport: SMALL_WINDOW });
test.describe.configure({ timeout: TEST_IN_3D_MS });

/** Leaves the battle once it has ended, by its only button, which says this. */
async function leave(page: Page, called: string): Promise<void> {
  await page.getByTestId("banner").getByRole("button", { name: called }).click(DRAWN);
}

test("a new game opens on the fight for the gate of Hell, which begins again until it is won; only then is there a camp", async ({ page }) => {
  const battlesKept = noteBattles(page);
  await page.goto(`/games?seed=${SEED}`);
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();

  // The place and why its guards look away are told while the field is made ready, and over the field.
  await expect(page.getByTestId("opening-screen").or(page.getByTestId("battle-opening")).getByText(THE_PLACE).first()).toBeVisible(DRAWN);
  await expect(page.getByTestId("battle-premise")).toHaveText(WHAT_TO_EXPECT, DRAWN);
  await expectToFit(page, "the opening fight's title");
  const battle = await skipOpening(page);
  await expect(battle).toHaveAttribute("data-phase", "walking");
  await expect(page.getByTestId("enemies")).toHaveText("No enemy in sight");
  const setOut = await chips(page, "waiting").count();
  expect(setOut).toBeGreaterThan(1);
  await expect(page.getByTestId("camp-screen")).toHaveCount(0);

  // There is no camp to go back to, so the battle's own options lead out of the game.
  await expect((await openOptions(battle)).getByRole("button", { name: "Main menu" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveScreenshot("before-the-gate.png", LAYOUT_ONLY);

  // Left or lost, it begins again with everybody, as if it had never been.
  await page.getByRole("button", { name: "Retreat" }).click();
  await leave(page, "Try again");
  await skipOpening(page);
  await expect(chips(page, "waiting")).toHaveCount(setOut);

  // So it does where the page is loaded anew.
  await page.reload();
  await skipOpening(page);
  await page.getByTestId("end-battle").getByRole("button").click();
  await page.getByRole("group", { name: "End the battle" }).getByRole("button", { name: "End the battle" }).click();
  await leave(page, "Count the losses");

  const afterBattle = await learnAll(page, DRAWN);
  await expect(afterBattle).toContainText("Victory");
  // Whatever became of them, the server has kept all three, the one that was left in the middle too.
  await expect.poll(battlesKept, DRAWN).toEqual(["retreated", "brokenOff", "endedByHand"]);
  await afterBattle.getByRole("button", { name: "Pitch camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible(DRAWN);
  await expect(band(page)).toHaveCount(setOut, DRAWN);
  // Nobody else is there yet, so there is nothing to do but to go in.
  await expect(page.getByRole("button", { name: "The gate of Hell" })).toBeVisible(DRAWN);
  await expect(page.getByRole("button", { name: "Missions", exact: true })).toHaveCount(0);
});
