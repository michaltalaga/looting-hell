import type { Page, Response } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** The seed every test's rolls start from, so battles repeat. */
export const SEED = 7;

/**
 * Has a spec's pages opened as on the computer that serves the game, by its own name: only there does a player get what
 * whoever makes the game needs, such as the way back to earlier moments. For `test.use`.
 */
export const OWN_COMPUTER = {
  baseURL: async ({ baseURL }: { readonly baseURL: string | undefined }, use: (baseURL: string | undefined) => Promise<void>) => use(baseURL?.replace("127.0.0.1", "localhost")),
};

/** A request that saves a game, as the camp makes after each change. */
export const isSave = (response: Response) => response.request().method() === "PUT" && response.url().includes("/api/games/");

/** Starts a new game the way a player does, from the list of games, and opens its camp with a fixed seed. Resolves to the game's id. */
export async function startGame(page: Page, warband = "Mad Meg's mob"): Promise<string> {
  await page.goto(`/games?seed=${SEED}`);
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("button", { name: `Lead ${warband}` }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  const gameId = new URL(page.url()).searchParams.get("game");
  if (gameId === null) throw new Error("The camp's address names no game");
  await page.goto(`/camp?game=${gameId}&seed=${SEED}`);
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  return gameId;
}
