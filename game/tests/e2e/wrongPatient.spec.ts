import type { Page } from "@playwright/test";
import { band, brought, chooseMission, lineUp, missions, readMission } from "./campPage.ts";
import { LEADER_FALLS } from "./dice.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { OWN_COMPUTER, startGame } from "./newGame.ts";

// A devil put to bed in the camp by mistake, and the mission that brings home whoever was left behind. What either looks like in 3D is for the tests of the scenes.
test.use({ draws3d: false, ...OWN_COMPUTER });

const RESCUE = "The wrong patient";
/** With this seed the first quick battle for whoever was left in hell is won. */
const WINS = 3;
/** Has a horned devil among its guards; by the dice of `LEADER_FALLS` two of the band are laid up by it. */
const WITH_A_DEVIL = "Plunder the sunken farm";
/** How long everything after a battle may take to be told, once the player won't wait for it. */
const TO_ITS_END = { timeout: 30_000 };

/** Fights the battle that a team was picked for at once, and has all told that came of it. */
async function fightAtOnce(page: Page) {
  await page.getByRole("button", { name: "Quick battle" }).click();
  const screen = page.getByTestId("after-battle");
  await expect(screen).toBeVisible();
  await screen.getByRole("button", { name: "Skip" }).click();
  await expect(screen).toHaveAttribute("data-phase", "known", TO_ITS_END);
  return screen;
}

test("whoever an admin has left in hell is in bed in the camp as a devil nobody takes for one, and is brought home by a mission of their own", async ({ page }) => {
  await startGame(page, "Mad Meg's mob", WINS);
  const fighters = band(page);
  await fighters.last().click();
  const card = page.locator("[data-fighter-card]");
  const name = (await card.getAttribute("aria-label"))!;
  await card.getByRole("button", { name: "Status" }).click();
  const statuses = page.getByTestId("statuses");
  await statuses.getByRole("button", { name: "Left in Hell" }).click();
  await statuses.getByRole("button", { name: "Save" }).click();

  // Under the same name, and with an ailment that says to the player alone who that is.
  await expect(card).toHaveAttribute("aria-label", name);
  await expect(card).toContainText("two swellings on the head");
  await expect(fighters).toHaveCount(6);
  await expectToFit(page, "the card of a devil in somebody's bed");
  await page.keyboard.press("Escape");

  const known = await readMission(page, RESCUE);
  await expect((await missions(page)).locator("[data-mission]").filter({ hasText: RESCUE })).toContainText(name);
  await expect(known).toContainText("Cornelis Baert");
  await expectToFit(page, "the mission for whoever was left in hell");
  await chooseMission(page, RESCUE);
  await expect(lineUp(page).filter({ hasText: name })).toBeDisabled();

  const screen = await fightAtOnce(page);
  await expect(brought(page)).toHaveText(`${name} is home`);
  await expectToFit(page, "somebody brought home from hell");
  await screen.getByRole("button", { name: "Back to camp" }).click();
  await fighters.filter({ hasText: name }).click();
  await expect(card).toHaveAttribute("aria-label", name);
  await expect(card).not.toContainText("two swellings on the head");
  await page.keyboard.press("Escape");
  await expect((await missions(page)).locator("[data-mission]").filter({ hasText: RESCUE })).toHaveCount(0);
});

test("once an admin has it switched on, the bearers bring a devil from a battle won against some in place of one of the wounded", async ({ page }) => {
  await startGame(page, "Mad Meg's mob", LEADER_FALLS.seed);
  const debug = page.getByTestId("debug");
  await debug.getByRole("button", { name: "Debug" }).click();
  await debug.getByRole("group", { name: "Funny things" }).getByRole("button", { name: RESCUE }).click();
  await debug.getByRole("button", { name: "Save" }).click();
  await page.keyboard.press("Escape");
  await expect((await missions(page)).locator("[data-mission]").filter({ hasText: RESCUE })).toHaveCount(0);

  await chooseMission(page, WITH_A_DEVIL);
  const screen = await fightAtOnce(page);
  const patient = screen.locator(".fate-tag").filter({ hasText: "Two swellings on the head" });
  await expect(patient).toHaveCount(1);
  const name = (await patient.locator(".plate-name").textContent())!;
  await screen.getByRole("button", { name: "Back to camp" }).click();
  await expect((await missions(page)).locator("[data-mission]").filter({ hasText: RESCUE })).toContainText(name);
});
