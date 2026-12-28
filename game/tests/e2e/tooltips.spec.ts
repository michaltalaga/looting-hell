import { band, building, KIT_CARD_LAYOUT, takeMission } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { chooseLook } from "./optionsTray.ts";
import { expectOwnTips, expectTold, tooltip } from "./tooltips.ts";

// What shows when the mouse rests on something: the game's own sheet, never the browser's.
test.use({ draws3d: false });

test("a sign says what it stands for once the mouse rests on it, the next one at once, and nothing once the mouse has gone on", async ({ page }) => {
  await startGame(page);
  await band(page).first().click();
  await expectOwnTips(page, "a fighter's card");
  const signs = page.locator(".camp-card-slot .stat-row > span");
  await expectTold(page, signs.nth(0), "Level");
  await expect(tooltip(page).locator(".tip-ground"), "wears the warband's own sheet").toHaveCSS("border-image-source", /url\(/);
  await expectTold(page, signs.nth(1), "XP");
  await expect(tooltip(page)).toHaveScreenshot("tooltip.png", KIT_CARD_LAYOUT);
  await expectTold(page, page.locator(".camp-card-slot .weapon-picture").first(), "Frying pan");
  await page.mouse.move(400, 700);
  await expect(tooltip(page)).toHaveCount(0);
});

test("a button that can't be pressed says why, its gold as an icon, in pixel art too", async ({ page }) => {
  await startGame(page);
  const forge = async () => (await building(page, "cauldron-forge")).getByRole("button", { name: /Build/ });
  await (await building(page, "bell-of-alarms")).getByRole("button", { name: /Build/ }).click();
  await (await building(page, "gaping-jaw")).getByRole("button", { name: /Build/ }).click();
  for (const look of ["3d", "pixel-2"]) {
    await chooseLook(page, look);
    await expect(await forge()).toBeDisabled();
    await expectTold(page, await forge(), /^Too dear: it costs.*160.*140/);
    await expect(tooltip(page).locator(".gold-sum")).toHaveCount(2);
    await expect(tooltip(page).locator(".painted-icon").first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip(page)).toHaveCount(0);
  }
});

test("what is told goes once its button is pressed, and with the screen it was on", async ({ page }) => {
  await startGame(page);
  await takeMission(page);
  const quick = page.getByRole("button", { name: "Quick battle" });
  await expectTold(page, quick, "Choose at least one fighter.");
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-scene")).toBeVisible();
  await expect(tooltip(page)).toHaveCount(0);
});
