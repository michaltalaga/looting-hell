import type { Page } from "@playwright/test";
import { KIT_LAYOUT, band, chooseMission, coffer, funds, lineUp, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, OWN_COMPUTER, startGame } from "./newGame.ts";
import { signInAs } from "./signInPage.ts";

// What the tools do needs no 3D to be seen.
test.use({ draws3d: false });

const debug = (page: Page) => page.getByTestId("debug");

test("a guest's camp offers no debug tools", async ({ page }) => {
  await startGame(page);
  await expect(funds(page)).toContainText("500 gold");
  await expect(debug(page)).toHaveCount(0);
  await (await band(page)).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  await expect(page.getByTestId("statuses")).toHaveCount(0);
});

test("an admin on the site is offered debug tools, but no statuses, as there is no going back from a death there", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await expect(debug(page)).toBeVisible();
  await (await band(page)).last().click();
  await expect(page.locator("[data-fighter-card]")).toBeVisible();
  await expect(page.getByTestId("statuses")).toHaveCount(0);
});

test.describe("on the computer that serves the game", () => {
  test.use(OWN_COMPUTER);

  test("a fighter is given statuses on their card and freed of them, and all is saved, even death", async ({ page }) => {
    await startGame(page);
    const fighters = await band(page);
    await expect(fighters).toHaveCount(6);
    await fighters.last().click();
    const card = page.locator("[data-fighter-card]");
    const name = (await card.getAttribute("aria-label")) ?? "";
    const status = (label: string) => page.getByTestId("statuses").getByRole("button", { name: label });
    await expect(status("Cracked skull")).toBeHidden();
    await page.getByTestId("statuses").getByText("Status").click();
    await page.mouse.move(0, 0);
    await expect(card).toHaveScreenshot("statuses-open.png", { threshold: KIT_LAYOUT.threshold, stylePath: KIT_LAYOUT.stylePath });

    await status("Cracked skull").click();
    await expect(status("Cracked skull")).toHaveAttribute("aria-pressed", "true");
    await expect(card).toContainText("Misses 2 missions");
    await expect(fighters.last()).toContainText("cracked skull");
    await status("Lost an eye").click();
    await expect(card).toContainText("lost an eye");
    await status("Cracked skull").click();
    await expect(card).not.toContainText("Misses");
    await status("Owed wages").click();
    await expect(card).toContainText(/Owed \d+ gold/);
    await status("Deep wounds").click();
    await expect(card).toContainText("Misses 1 mission");

    // Who leads takes no wage, so none can be owed; and dead, somebody else leads.
    await fighters.first().click();
    await expect(status("Owed wages")).toBeDisabled();
    await status("Dead").click();
    await expect(fighters).toHaveCount(5);
    await expect(page.locator(".line-up-card.leader")).toHaveCount(1);

    await page.reload();
    await expect(await band(page)).toHaveCount(5);
    await takeMission(page);
    await expect(lineUp(page).filter({ hasText: name })).toBeDisabled();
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
