import type { Page } from "@playwright/test";
import { band, building, chooseMission, coffer, funds, hellMap, KIT_CARD_LAYOUT, learnAll, lineUp, mapInFront, missions, takeMission } from "./campPage.ts";
import { switchDrollery } from "./drolleries.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, OWN_COMPUTER, startGame } from "./newGame.ts";
import { layoutOnly } from "./screenshots.ts";
import { signInAs } from "./signInPage.ts";

// What the tools do needs no 3D to be seen.
test.use({ draws3d: false });

/** The admin's tray, whose list of drolleries is left out. */
const TRAY_LAYOUT = layoutOnly("kitPieces.css", "kitLayout.css", "artHidden.css", "drolleriesHidden.css");

/** The address of a fighter's picture that shows an eye lost for good. */
const MARKED = /-lost-eye/;

const debug = (page: Page) => page.getByTestId("debug");

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("a fighter's statuses are chosen on their card and come once saved, even death, from which they are brought back", async ({ page }) => {
    await startGame(page);
    const fighters = band(page);
    await expect(fighters).toHaveCount(6);
    await fighters.last().click();
    const card = page.locator("[data-fighter-card]");
    const name = (await card.getAttribute("aria-label")) ?? "";
    const statuses = page.getByTestId("statuses");
    const status = (label: string) => statuses.getByRole("button", { name: label });
    const save = statuses.getByRole("button", { name: "Save" });
    const shown = card.locator(".fighter-card-figure img");
    await expect(status("Cracked skull")).toBeHidden();
    await card.getByRole("button", { name: "Status" }).click();
    await expect(save).toBeDisabled();

    await status("Cracked skull").click();
    await status("Lost an eye").click();
    await expect(statuses).toContainText("−1 Shoot for good");
    await status("Cracked skull").click();
    await status("Cracked skull").click();
    await expect(statuses).toContainText("Taken to a sickbed");
    await page.mouse.move(0, 0);
    await expect(card).toHaveScreenshot("statuses-chosen.png", KIT_CARD_LAYOUT);
    await expect(card).not.toContainText("Misses 2 missions with");
    await expect(shown).not.toHaveAttribute("src", MARKED);
    await expect(fighters.last()).not.toContainText("cracked skull");
    await save.click();
    await expect(save).toBeDisabled();
    await expect(status("Cracked skull")).toHaveAttribute("aria-pressed", "true");
    await expect(fighters.last()).toContainText("cracked skull");
    await expect(card).toContainText("lost an eye");
    await expect(shown).toHaveAttribute("src", MARKED);

    await status("Deep wounds").click();
    await expect(status("Cracked skull")).toHaveAttribute("aria-pressed", "false");
    await statuses.getByRole("button", { name: "Discard" }).click();
    await expect(status("Cracked skull")).toHaveAttribute("aria-pressed", "true");
    await status("Cracked skull").click();
    await status("Owed wages").click();
    await save.click();
    await expect(fighters.last()).not.toContainText("cracked skull");
    await expect(card).toContainText(/Owed \d+ gold/);

    await status("Dead").click();
    await expect(fighters).toHaveCount(6);
    await save.click();
    await expect(fighters).toHaveCount(5);
    await expect(card).toHaveAttribute("aria-label", name);
    await expect(card).toContainText("Died with 0 XP");
    await expect(statuses).toContainText("to bring them back");
    await expect(status("Deep wounds")).toBeDisabled();
    await status("Dead").click();
    await save.click();
    await expect(fighters).toHaveCount(6);
    await expect(card).toContainText("lost an eye");

    // Who leads takes no wage, so none can be owed; and dead, somebody else leads.
    await status("Deep wounds").click();
    await save.click();
    await fighters.first().click();
    await expect(status("Owed wages")).toBeDisabled();
    await status("Dead").click();
    await save.click();
    await expect(fighters).toHaveCount(5);
    await expect(page.locator(".line-up-card.leader")).toHaveCount(1);

    await page.reload();
    await expect(band(page)).toHaveCount(5);
    await band(page).last().click();
    await expect(shown).toHaveAttribute("src", MARKED);
    await takeMission(page);
    await expect(lineUp(page).filter({ hasText: name })).toBeDisabled();
  });
});

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("a building is removed at a click on its card, with no gold for it", async ({ page }) => {
    await startGame(page);
    const tent = await building(page, "bonesetters-tent");
    await page.mouse.move(0, 0);
    await expect(tent).toHaveScreenshot("building-tools.png", KIT_CARD_LAYOUT);
    await tent.getByRole("button", { name: "Remove" }).click();
    await expect(tent).toContainText("Not built");
    await expect(tent.locator(".admin-tool")).toHaveCount(0);
    await expect(funds(page)).toHaveText("500");
  });
});

test("an admin adds gold in debug mode on any screen, and finds it saved", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await expect(funds(page)).toHaveText("500");

  await debug(page).getByRole("button", { name: "Debug" }).click();
  const tray = debug(page).getByRole("group", { name: "Debug" });
  await expect(tray).toBeVisible();
  // On a slow machine the camp behind it comes later.
  await expect(page.getByTestId("camp-scene").locator("[data-fighter]").first()).toBeVisible();
  await expect(page).toHaveScreenshot("debug-open.png", { ...TRAY_LAYOUT, fullPage: true });

  await tray.getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toHaveText("600");
  await tray.getByRole("button", { name: "+1000 gold" }).click();
  await expect(funds(page)).toHaveText("1600");
  await page.keyboard.press("Escape");
  await expect(tray).toBeHidden();
  await expect(await coffer(page)).toContainText("Added in debug mode+100");
  await expect(page.getByTestId("ledger-total")).toHaveText("1600 gold");

  const saved = page.waitForResponse(isSave);
  await chooseMission(page);
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toHaveText("1600");
  await debug(page).getByRole("button", { name: "Debug" }).click();
  await debug(page).getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toHaveText("1700");
});

test("an admin gives the band relics, with which it opens levels of hell, and missions done, and takes them away again", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  const districts = (await hellMap(page)).locator("[data-district]");
  await expect(districts).toHaveCount(5);
  await debug(page).getByRole("button", { name: "Debug" }).click();
  const tray = debug(page).getByRole("group", { name: "Debug" });
  const relics = tray.getByRole("group", { name: "Relics" });
  const done = tray.getByRole("group", { name: "Missions done" });
  const save = tray.getByRole("button", { name: "Save" });
  const lit = tray.getByRole("button", { pressed: true });
  await expect(save).toBeDisabled();
  await done.getByRole("button", { name: "Silence the cantor" }).click();
  await expect(tray).toContainText("Gone from the missions board");
  await relics.getByRole("button", { name: "Toe of St. Servatius" }).click();
  await expect(tray).toContainText("Opens the way to The Storm");
  await expectToFit(page, "the relics and the missions chosen by an admin");
  await page.mouse.move(0, 0);
  await expect(tray).toHaveScreenshot("milestones-chosen.png", TRAY_LAYOUT);
  await expect(districts).toHaveCount(5);
  const saved = page.waitForResponse(isSave);
  await save.click();
  const wayDown = mapInFront(page).locator("[data-below]");
  await expect(wayDown).toHaveAttribute("aria-label", /Toe of St\. Servatius/);
  await expect(save).toBeDisabled();
  await saved;

  await page.reload();
  await expect(wayDown).toHaveAttribute("aria-label", /Toe of St\. Servatius/);
  await expect(districts).toHaveCount(5);
  await page.getByRole("button", { name: "Press the relic to it" }).click();
  await expect(page.getByTestId("map-screen").locator(".seal-breaking canvas")).toBeVisible();
  // The player needn't wait until the seal is gone and the level drawn: a click has it there, and does nothing else, where it would leave the map otherwise.
  await page.mouse.click(4, 400);
  await expect(page.getByTestId("map-screen").locator("[data-district]:visible")).toHaveCount(9);
  await page.keyboard.press("Escape");
  await missions(page);
  await expect(page.locator("[data-mission]")).toHaveCount(2);
  await debug(page).getByRole("button", { name: "Debug" }).click();
  await expect(lit).toHaveText(["Toe of St. Servatius", "Silence the cantor"]);
  for (const name of ["Toe of St. Servatius", "Silence the cantor"]) await tray.getByRole("button", { name }).click();
  await save.click();
  await expect(lit).toHaveCount(0);
  await expect(page.locator("[data-mission]")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(tray).toBeHidden();
  await page.getByRole("button", { name: "Back to camp" }).click();
  await hellMap(page);
  await expect(districts).toHaveCount(5);
});

test("an admin has how the dead really died written on their cards, and has it gone again", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await chooseMission(page, "Plunder the sunken farm");
  // With the tests' seed the first quick battle kills the leader.
  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  const card = page.locator("[data-fighter-card].is-dead");
  const epitaph = card.getByTestId("epitaph");
  await afterBattle.locator("[data-fighter]").first().click();
  await expect(card).toBeVisible();
  await expect(epitaph).toHaveCount(0);
  await switchDrollery(page, "Epitaphs");
  await expect(epitaph).toHaveText(/^[A-Z].+\.$/);
  await expect(card).toHaveScreenshot("epitaph.png", KIT_CARD_LAYOUT);
  await switchDrollery(page, "Epitaphs");
  await expect(epitaph).toHaveCount(0);
});

test("an admin has something funny there for good, until switched off, and is told what there is to see of it", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await debug(page).getByRole("button", { name: "Debug" }).click();
  const tray = debug(page).getByRole("group", { name: "Debug" });
  const funny = tray.getByRole("group", { name: "Funny things" });
  const tipped = funny.getByRole("button", { name: "Tipped into the grave" });
  const lit = funny.getByRole("button", { pressed: true });
  const save = tray.getByRole("button", { name: "Save" });
  await expect(lit).toHaveCount(0);
  await tipped.click();
  await expect(tray).toContainText("tip them in");
  await expectToFit(page, "something funny chosen by an admin");
  const saved = page.waitForResponse(isSave);
  await save.click();
  await expect(save).toBeDisabled();
  await saved;

  await page.reload();
  await debug(page).getByRole("button", { name: "Debug" }).click();
  await expect(lit).toHaveText(["Tipped into the grave"]);
  await tipped.click();
  await save.click();
  await expect(lit).toHaveCount(0);
});
