import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Page, Response, Route } from "@playwright/test";
import { newFighter } from "../../src/application/fighterFactory.ts";
import type { CampaignState } from "../../src/domain/model/campaign.ts";
import type { Warband, WarbandType } from "../../src/domain/model/warband.ts";
import { findRecruit, joinedBy } from "../../src/domain/model/warband.ts";
import { BAND_OF_SIX, HOME_OF_SIX } from "../bandOfSix.ts";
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
export const GAMES_FROM_CAMP = `/games?seed=${SEED}&start=grown`;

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

/** Mad Meg's mob as the content has it now. */
const readMob = async () => JSON.parse(await readFile(join(import.meta.dirname, "../../src/themes/lootingHell/content/warbands/mad-megs-mob.json"), "utf8")) as WarbandType;

/** The address a new game is sent to, as it is made. */
const NEW_GAMES = "**/api/games";

/** A new game of Mad Meg's mob on its way to be kept gets the tests' own band and its camp; any other goes as it is. */
async function withBandOfSix(route: Route): Promise<void> {
  const request = route.request();
  if (request.method() !== "POST") return route.fallback();
  const sent = request.postDataJSON() as { readonly state: { readonly campaign: CampaignState } };
  const { campaign } = sent.state;
  const mob = await readMob();
  if (campaign.warband.typeId !== mob.id) return route.fallback();
  const id = campaign.warband.fighters[0]!.grownBy!;
  const nobodyYet: Warband = { ...campaign.warband, fighters: [], nextSerial: 1 };
  const warband = BAND_OF_SIX.reduce((band, { recruitId, name }) => joinedBy(band, newFighter(band, findRecruit(mob, recruitId)!, name, { id })), nobodyYet);
  return route.continue({ postData: { ...sent, state: { ...sent.state, campaign: { ...campaign, warband, home: HOME_OF_SIX } } } });
}

/**
 * Starts a new game the way a player does, from the list of games, but in camp at once, and opens its camp with a fixed seed, every test's unless it needs one of its own.
 * Mad Meg's mob sets out with the tests' own band: who really starts is for the specs about new games, which lead a warband themselves. Resolves to the game's id.
 */
export async function startGame(page: Page, warband = "Mad Meg's mob", seed = SEED): Promise<string> {
  await page.goto(GAMES_FROM_CAMP);
  await page.getByRole("button", { name: "New game" }).click();
  await page.route(NEW_GAMES, withBandOfSix);
  const gameId = await leadWarband(page, warband);
  await page.unroute(NEW_GAMES, withBandOfSix);
  await page.goto(`/camp?game=${gameId}&seed=${seed}`);
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  return gameId;
}
