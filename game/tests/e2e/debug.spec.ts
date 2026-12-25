import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, building, chooseMission, coffer, funds, lineUp, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, OWN_COMPUTER, startGame } from "./newGame.ts";
import { signInAs } from "./signInPage.ts";

// What the tools do needs no 3D to be seen.
test.use({ draws3d: false });

/** The address of a fighter's picture that shows an eye lost for good. */
const MARKED = /-lost-eye/;

const debug = (page: Page) => page.getByTestId("debug");

test("a guest's camp offers no debug tools", async ({ page }) => {
  await startGame(page);
  await expect(funds(page)).toContainText("500 gold");
  await expect(debug(page)).toHaveCount(0);
  await band(page).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  await expect(page.getByTestId("statuses")).toHaveCount(0);
});

test("an admin on the site is offered debug tools, but no statuses, as there is no going back from a death there", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await expect(debug(page)).toBeVisible();
  await band(page).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  await expect(page.getByTestId("statuses")).toHaveCount(0);
});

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
    await statuses.getByText("Status").click();
    await expect(save).toBeDisabled();

    await status("Cracked skull").click();
    await status("Lost an eye").click();
    await expect(statuses).toContainText("−1 Toughness for good");
    await status("Cracked skull").click();
    await status("Cracked skull").click();
    await expect(statuses).toContainText("Taken to a sickbed");
    await page.mouse.move(0, 0);
    await expect(card).toHaveScreenshot("statuses-chosen.png", { threshold: KIT_LAYOUT.threshold, stylePath: KIT_LAYOUT.stylePath });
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
    await expect(tent).toHaveScreenshot("building-tools.png", { threshold: KIT_LAYOUT.threshold, stylePath: KIT_LAYOUT.stylePath });
    await tent.getByRole("button", { name: "Remove" }).click();
    await expect(tent).toContainText("Not built");
    await expect(tent.getByTestId("building-tools")).toHaveCount(0);
    await expect(funds(page)).toContainText("500 gold");
  });
});

test("an admin adds gold in debug mode on any screen, and finds it saved", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await expect(funds(page)).toContainText("500 gold");

  await debug(page).getByRole("button", { name: "Debug" }).click();
  const tray = debug(page).getByRole("group", { name: "Debug" });
  await expect(tray).toBeVisible();
  await expect(page).toHaveScreenshot("debug-open.png", KIT_LAYOUT);

  await tray.getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toContainText("600 gold");
  await tray.getByRole("button", { name: "+1000 gold" }).click();
  await expect(funds(page)).toContainText("1600 gold");
  await page.keyboard.press("Escape");
  await expect(tray).toBeHidden();
  await expect(await coffer(page)).toContainText("Added in debug mode+100");
  await expect(page.getByTestId("ledger-total")).toHaveText("1600");

  const saved = page.waitForResponse(isSave);
  await chooseMission(page);
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toContainText("1600 gold");
  await debug(page).getByRole("button", { name: "Debug" }).click();
  await debug(page).getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toContainText("1700 gold");
});
