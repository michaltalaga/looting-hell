import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";
import { TEST_PLAYER } from "./fakeSignInProvider.ts";
import { expect, test } from "./fixtures.ts";
import { isSave, SEED } from "./newGame.ts";

/** Layout only, at the threshold that absorbs edges drawn differently by Chromium's builds (docs/memory.md). */
const LAYOUT_ONLY = { threshold: 0.6, stylePath: fileURLToPath(new URL("gamesLayout.css", import.meta.url)) };
const PHONE = { width: 390, height: 844 };

const list = (page: Page) => page.getByTestId("games-list");
const slot = (page: Page, warband: string) => page.getByRole("article", { name: warband });

/** Opens the list of games from the title screen, as a player does. The title's intro is skipped (less motion) so a busy machine can't outlast the wait; the games screens are then seen with full motion. */
async function openGames(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/?seed=${SEED}`);
  await expect(page.getByText("Press any key")).toBeVisible();
  await page.keyboard.press("Enter");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("menuitem", { name: /Campaign/ }).click();
  await expect(list(page)).toBeVisible();
}

/** Starts a game with the warband from the list of games, and comes back to the list once the camp has saved it. */
async function newGame(page: Page, warband: string): Promise<string> {
  await page.getByRole("button", { name: "New game" }).click();
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: `Lead ${warband}` }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await saved;
  await expect(page.locator(".warband-name")).toHaveText(warband);
  const gameId = new URL(page.url()).searchParams.get("game") ?? "";
  await page.getByRole("button", { name: "Your games" }).click();
  await expect(list(page)).toBeVisible();
  return gameId;
}

async function signIn(page: Page): Promise<void> {
  await page.goto("/account");
  await page.getByRole("link", { name: "Sign in with Test" }).click();
  await page.getByRole("link", { name: `Sign in as ${TEST_PLAYER.name}` }).click();
  await expect(page.getByText(TEST_PLAYER.name)).toBeVisible();
}

test("a guest starts a game with the warband they choose, and finds it in their games", async ({ page }) => {
  await openGames(page);
  await expect(page.locator("[data-game]")).toHaveCount(0);
  await expect(page.getByText(/playing as a guest/)).toBeVisible();

  await page.getByRole("button", { name: "New game" }).click();
  const choices = page.getByTestId("games-choose");
  await expect(choices.getByRole("heading", { level: 2 })).toHaveText(["Mad Meg's mob", "Landsknecht company"]);
  await expect(slot(page, "Landsknecht company").getByRole("img")).toHaveCount(6);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(list(page)).toBeVisible();

  await newGame(page, "Landsknecht company");
  await expect(slot(page, "Landsknecht company")).toContainText("No battles yet");
  await slot(page, "Landsknecht company").getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".warband-name")).toHaveText("Landsknecht company");
});

test("a game is deleted only once the player confirms", async ({ page }) => {
  await openGames(page);
  await newGame(page, "Mad Meg's mob");
  const game = slot(page, "Mad Meg's mob");
  await game.getByRole("button", { name: "Delete Mad Meg's mob" }).click();
  await game.getByRole("button", { name: "Keep" }).click();
  await expect(page.locator("[data-game]")).toHaveCount(1);

  await game.getByRole("button", { name: "Delete Mad Meg's mob" }).click();
  await game.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.locator("[data-game]")).toHaveCount(0);
  await page.reload();
  await expect(list(page)).toBeVisible();
  await expect(page.locator("[data-game]")).toHaveCount(0);
});

test("a guest's games move to their account when they sign in, and follow the account to another browser", async ({ page, browser }) => {
  await openGames(page);
  const gameId = await newGame(page, "Mad Meg's mob");

  await signIn(page);
  await page.goto("/games");
  await expect(page.locator(`[data-game="${gameId}"]`)).toBeVisible();
  await expect(page.getByText(/playing as a guest/)).toHaveCount(0);

  const elsewhere = await browser.newPage();
  await signIn(elsewhere);
  await elsewhere.goto("/games");
  await expect(elsewhere.locator(`[data-game="${gameId}"]`)).toBeVisible();
  await elsewhere.close();

  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto("/games");
  await expect(list(page)).toBeVisible();
  await expect(page.locator(`[data-game="${gameId}"]`)).toHaveCount(0);
});

test("the games screens are laid out tidily on a desktop and a phone", async ({ page }) => {
  await openGames(page);
  await newGame(page, "Mad Meg's mob");
  await newGame(page, "Landsknecht company");
  // Times differ run to run; their place on the card is what counts.
  const mask = [page.locator(".slot-text .small")];
  await expect(page).toHaveScreenshot("list-desktop.png", { ...LAYOUT_ONLY, mask });
  await page.getByRole("button", { name: "New game" }).click();
  await expect(page).toHaveScreenshot("choose-desktop.png", { ...LAYOUT_ONLY, fullPage: true });
  await page.setViewportSize(PHONE);
  await expect(page).toHaveScreenshot("choose-phone.png", { ...LAYOUT_ONLY, fullPage: true });
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveScreenshot("list-phone.png", { ...LAYOUT_ONLY, mask, fullPage: true });
});
