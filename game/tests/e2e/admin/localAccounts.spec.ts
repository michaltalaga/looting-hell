import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { ADMIN_ACCOUNT, PLAYER_ACCOUNTS } from "../../../admin/localAccounts.ts";
import { funds } from "../campPage.ts";
import { expect, test } from "../fixtures.ts";
import { startGame } from "../newGame.ts";
import { LOOSE_EDGES } from "../screenshots.ts";
import { LOCAL_GAME_URLS, startLocalGame } from "./localGame.ts";
import type { LocalGame } from "./localGame.ts";

/** How long the tests may take: the server starts first. */
const TIMEOUT_MS = 120_000;
/** Where the server keeps each player's games. Any other place would lose those a developer has already. */
const KEPT_GAMES = ".wrangler/state/v3/do/looting-hell-GamesObject";
const [PLAYER, OTHER_PLAYER] = PLAYER_ACCOUNTS as [string, string];

let game: LocalGame;

// Who is signed in needs no 3D to be seen.
test.use({ baseURL: LOCAL_GAME_URLS.accounts, draws3d: false });
test.describe.configure({ mode: "default", timeout: TIMEOUT_MS });
test.beforeAll(async () => {
  test.setTimeout(TIMEOUT_MS);
  game = await startLocalGame(LOCAL_GAME_URLS.accounts);
});
test.afterAll(() => game.stop());

const guestNote = (page: Page) => page.getByText(/playing as a guest/);
const debugTools = (page: Page) => page.getByTestId("debug");
const savedGame = (page: Page, id: string) => page.locator(`[data-game="${id}"]`);

/** Opens the list of games, which says whose they are once they have loaded. */
async function openGames(page: Page): Promise<void> {
  await page.goto("/games");
  await expect(page.getByTestId("games-list")).toBeVisible();
}

/** Clicks an account on the account page, which leads to the game's title screen. */
async function become(page: Page, verb: "Sign in as" | "Switch to", account: string): Promise<void> {
  await page.goto("/account");
  await page.getByRole("link", { name: `${verb} ${account}` }).click();
  await expect(page).toHaveURL("/");
}

test("the game opens signed in as the admin, on the page that was asked for", async ({ page }) => {
  await openGames(page);
  await expect(page).toHaveURL("/games");
  await expect(guestNote(page)).toHaveCount(0);

  await page.goto("/account");
  await expect(page.locator(".user")).toHaveText(ADMIN_ACCOUNT);
  await expect(page.getByRole("link", { name: "Every account" })).toBeVisible();
  await expect(page).toHaveScreenshot("signed-in-as-admin.png", LOOSE_EDGES);
});

test("one click switches to another account, with games of its own and no debug tools", async ({ page }) => {
  const adminsGame = await startGame(page);
  await expect(debugTools(page)).toBeVisible();

  await become(page, "Switch to", PLAYER);
  await openGames(page);
  await expect(guestNote(page)).toHaveCount(0);
  await expect(page.locator("[data-game]")).toHaveCount(0);
  const playersGame = await startGame(page);
  await expect(funds(page)).toBeVisible();
  await expect(debugTools(page)).toHaveCount(0);

  await become(page, "Switch to", ADMIN_ACCOUNT);
  await openGames(page);
  await expect(savedGame(page, adminsGame)).toBeVisible();
  await expect(savedGame(page, playersGame)).toHaveCount(0);
  expect((await readdir(join(game.folder, KEPT_GAMES))).length).toBeGreaterThan(1);
});

test("whoever signs out plays on as a guest until they click an account", async ({ page }) => {
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("link", { name: `Sign in as ${ADMIN_ACCOUNT}` })).toBeVisible();
  await expect(page).toHaveScreenshot("signed-out.png", LOOSE_EDGES);
  await openGames(page);
  await expect(guestNote(page)).toBeVisible();

  await become(page, "Sign in as", OTHER_PLAYER);
  await openGames(page);
  await expect(guestNote(page)).toHaveCount(0);
});
