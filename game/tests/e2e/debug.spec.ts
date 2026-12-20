import type { Page } from "@playwright/test";
import { KIT_LAYOUT, coffer, funds } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, startGame } from "./newGame.ts";
import { signInAs } from "./signInPage.ts";

const debug = (page: Page) => page.getByTestId("debug");

test("a guest's camp offers no debug tools", async ({ page }) => {
  await startGame(page);
  await expect(funds(page)).toContainText("120 gold");
  await expect(debug(page)).toHaveCount(0);
});

test("an admin adds gold in debug mode on any screen, and finds it saved", async ({ page }) => {
  await signInAs(page);
  await startGame(page);
  await expect(funds(page)).toContainText("120 gold");

  await debug(page).getByRole("button", { name: "Debug" }).click();
  const tray = debug(page).getByRole("group", { name: "Debug" });
  await expect(tray).toBeVisible();
  await expect(page).toHaveScreenshot("debug-open.png", KIT_LAYOUT);

  await tray.getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toContainText("220 gold");
  await tray.getByRole("button", { name: "+1000 gold" }).click();
  await expect(funds(page)).toContainText("1220 gold");
  await page.keyboard.press("Escape");
  await expect(tray).toBeHidden();
  await expect(await coffer(page)).toContainText("Added in debug mode+100");
  await expect(page.getByTestId("ledger-total")).toHaveText("1220");

  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: "To the muster" }).click();
  await saved;
  await page.reload();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
  await expect(funds(page)).toContainText("1220 gold");
  await debug(page).getByRole("button", { name: "Debug" }).click();
  await debug(page).getByRole("button", { name: "+100 gold" }).click();
  await expect(funds(page)).toContainText("1320 gold");
});
