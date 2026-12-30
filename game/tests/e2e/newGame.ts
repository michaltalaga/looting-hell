import type { Page, Response } from "@playwright/test";
import { SEED } from "./dice.ts";
import { expect } from "./fixtures.ts";
import { layoutOnly } from "./screenshots.ts";

/** How screenshots of the player's games and of the choice of a warband are compared. */
export const GAMES_LAYOUT = layoutOnly("kitPieces.css", "gamesLayout.css");

/**
 * Has a spec's pages opened as on the computer that serves the game, by its own name: only there does a player get what
 * whoever makes the game needs, such as the way back to earlier moments. For `test.use`.
 */
export const OWN_COMPUTER = {
  baseURL: async ({ baseURL }: { readonly baseURL: string | undefined }, use: (baseURL: string | undefined) => Promise<void>) => use(baseURL?.replace("127.0.0.1", "localhost")),
};

/** The player's games, where a new one begins in camp at once: the fight every game opens with has a test of its own, and all others would have to win it first. */
export const GAMES_FROM_CAMP = `/games?seed=${SEED}&start=ready`;

/** A request that saves a game, as the camp makes after each change. */
export const isSave = (response: Response) => response.request().method() === "PUT" && response.url().includes("/api/games/");

/**
 * Leads a new game with the warband, on the page where one is chosen, and waits until its camp stands open and saved. Resolves to the game's id.
 * The save comes first: a page left while it saves never hears that it did, and how long a busy machine takes to load the camp doesn't count as time to show it.
 */
export async function leadWarband(page: Page, warband: string): Promise<string> {
  const saved = page.waitForResponse(isSave);
  await page.getByRole("button", { name: `Lead ${warband}` }).click();
  await saved;
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const gameId = new URL(page.url()).searchParams.get("game");
  if (gameId === null) throw new Error("The camp's address names no game");
  return gameId;
}

/** Starts a new game the way a player does, from the list of games, but in camp at once, and opens its camp with a fixed seed, every test's unless it needs one of its own. Resolves to the game's id. */
export async function startGame(page: Page, warband = "Mad Meg's mob", seed = SEED): Promise<string> {
  await page.goto(GAMES_FROM_CAMP);
  await page.getByRole("button", { name: "New game" }).click();
  const gameId = await leadWarband(page, warband);
  await page.goto(`/camp?game=${gameId}&seed=${seed}`);
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  return gameId;
}
