import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";
import { DRAWN } from "./patience.ts";
import { layoutOnly } from "./screenshots.ts";

// What the camp's browser tests share: its parts on the page, the cards they open, and how its screenshots are compared.

/**
 * The camp in its UI kit, compared by layout: where each piece sits and how wide its edges are, the painted
 * pictures and the 3D drawing left out (only the windows, plates and buttons laid over them are compared).
 */
export const KIT_CARD_LAYOUT = layoutOnly("kitPieces.css", "kitLayout.css", "artHidden.css");
/** The same for a whole page, below the window's edge too. */
export const KIT_LAYOUT = { ...KIT_CARD_LAYOUT, fullPage: true };

export const funds = (page: Page) => page.getByTestId("funds");
/** What shows the camp: the camp in 3D, or what stands in for it in a browser that draws none (`draws3d: false`). */
export const scene = (page: Page) => page.getByTestId("camp-scene");
export const card = (page: Page, id: string) => page.locator(`[data-improvement="${id}"]`);

/** Everybody in the band, each with something to click. */
export const band = (page: Page) => scene(page).locator("[data-fighter]");

/** The people of the camp who aren't in the band, each with something to click. */
export const villagers = (page: Page) => scene(page).locator("[data-villager]");

/** Opens a building's card by clicking it in the camp, unless it is open already. */
export async function building(page: Page, id: string) {
  if (!(await card(page, id).isVisible())) await scene(page).locator(`[data-plot="${id}"]`).click();
  await expect(card(page, id)).toBeVisible();
  return card(page, id);
}

/** Opens the card of hires by clicking the place in the camp to hire at, unless it is open already. */
export async function hires(page: Page) {
  const hireCard = page.getByRole("article", { name: "Hire" });
  // Another card may lie over the way there. From somebody to hire, this leads straight back to all of them.
  if (!(await hireCard.isVisible()) && (await page.locator(".camp-card-slot").isVisible())) await page.keyboard.press("Escape");
  if (!(await hireCard.isVisible())) await scene(page).locator(".camp-hire").click();
  await expect(hireCard).toBeVisible();
  return hireCard;
}

/** Opens the card of somebody there is to hire, such as "Rioter", from among the others. */
export async function recruit(page: Page, name: string) {
  await (await hires(page)).getByRole("button", { name }).click();
  const recruitCard = page.getByRole("article", { name, exact: true });
  await expect(recruitCard).toBeVisible();
  return recruitCard;
}

/** The button on somebody's card that hires them. */
export const hiring = (recruitCard: Locator) => recruitCard.getByRole("button", { name: /^Hire/ });

/** Hires a fighter of a type, such as "Rioter", from their card. */
export async function hire(page: Page, name: string) {
  await hiring(await recruit(page, name)).click();
  await expect(page.getByRole("article", { name: "Hire" })).toBeVisible();
}

/** Opens the ledger by clicking the gold, unless it is open already. */
export async function coffer(page: Page) {
  if (!(await page.getByTestId("ledger").isVisible())) await page.getByTestId("coffer").getByRole("button").click();
  await expect(page.getByTestId("ledger")).toBeVisible();
  return page.getByTestId("ledger");
}

/** Goes from the camp to the board of missions, unless it shows already: by the board that stands in the camp, or by the button a browser that draws no 3D has instead. */
export async function missions(page: Page) {
  const board = page.getByTestId("board-screen");
  if (!(await board.isVisible())) await page.getByTestId("camp-screen").getByRole("button", { name: /^(Mission board|Missions)$/ }).click();
  await expect(board).toBeVisible();
  return board;
}

/** The mission for a relic, which no band can take before it has a place for relics (`hasReliquary`). */
export const FOR_A_RELIC = "Waylay the relic procession";

/** Has what is known of a mission slide out from under its parchment: unless named, the first on the board that any band may take. */
export async function readMission(page: Page, name?: string) {
  const board = await missions(page);
  const sheets = board.locator("[data-mission]");
  const mission = name ? sheets.filter({ hasText: name }) : sheets.filter({ hasNotText: FOR_A_RELIC }).first();
  const sheet = mission.getByRole("button");
  if ((await sheet.getAttribute("aria-expanded")) !== "true") await sheet.click();
  const known = board.locator(".quest-details:not([inert])");
  await expect(known).toBeVisible();
  return known;
}

/** Takes a mission, the first that any band may take unless named, to pick who goes. */
export async function takeMission(page: Page, name?: string) {
  await (await readMission(page, name)).getByRole("button", { name: "Take it" }).click();
  await expect(musterView(page)).toHaveAttribute("data-state", "ready", DRAWN);
}

/** What shows the band where a team is picked: the band in 3D before the gate, or cards in a browser that draws none. */
export const musterView = (page: Page) => page.getByTestId("muster-screen").locator(".muster-view");
/** Everybody in the band where a team is picked, each to be clicked: pressed for those who go. */
export const lineUp = (page: Page) => musterView(page).locator("button[data-fighter]");
/** What sends the team off, into the battle on the board. */
export const setOut = (page: Page) => page.getByRole("button", { name: "Through the gate" });
/**
 * Sends the team off into its battle and skips its walk into Hell by a key, as a player may: drawn on the CPU that walk takes
 * half a minute, and once took 90 s beside two other tests. The walk itself is looked at in `muster3d.spec.ts`, and played to its
 * end by the speed check.
 */
export async function goDown(page: Page) {
  await setOut(page).click();
  await expect(setOut(page)).toBeHidden();
  await page.keyboard.press("Space");
}

/** Opens the map of hell in the camp, unless it is open already: by the gate of Hell, or by the button a browser that draws no 3D has instead. */
export async function hellMap(page: Page) {
  const map = page.getByTestId("map-screen");
  if (!(await map.isVisible())) await page.getByTestId("camp-screen").getByRole("button", { name: /^(The gate of Hell|Into Hell)$/ }).click();
  await expect(map).toBeVisible();
  return map;
}

/** The map of hell before the player: as the game changes, another is made ready under it, unseen, which it then fades off. */
export const mapInFront = (page: Page) => page.getByTestId("map-screen").locator(".hell-map:not(.getting-ready, .fading-off)");

/** Goes looting in a district of hell, to pick who goes. Before a band's first mission the ferry's landing has three imps to rob, and nothing is easier. */
export async function takeRaid(page: Page, district = "Ferry Landing") {
  const map = await hellMap(page);
  await map.locator("[data-district]").filter({ hasText: district }).click();
  await map.getByRole("button", { name: "Go there" }).click();
  await expect(musterView(page)).toHaveAttribute("data-state", "ready", DRAWN);
}

/** Takes a mission off the board and sends everyone fit on it. */
export async function chooseMission(page: Page, name?: string) {
  await takeMission(page, name);
  await sendEverybody(page);
}

/** Goes looting in a district of hell with everyone fit. */
export async function chooseRaid(page: Page, district?: string) {
  await takeRaid(page, district);
  await sendEverybody(page);
}

export async function sendEverybody(page: Page) {
  // Nobody is chosen from a line-up that is not there yet.
  await expect(lineUp(page).first()).toBeVisible();
  // All at once: a click by the mouse waits for the button to hold still for some frames, seconds of them where the band is drawn in 3D.
  await lineUp(page).evaluateAll((fighters: HTMLElement[]) => fighters.filter((fighter) => fighter.getAttribute("aria-pressed") === "false").forEach((fighter) => fighter.click()));
  await expect(setOut(page)).toBeEnabled();
}

/** How long a click may take on a page drawn in 3D on a CPU, in milliseconds. */
const ONE_CLICK = 10_000;

/** What a battle brought, on the mission's sheet after it: things by name, and the gold it all came to. */
export const brought = (page: Page) => page.getByTestId("brought");

/** After a battle: skips to where all of it is told, the fates of the fallen and what everybody learnt. */
export async function learnAll(page: Page, { timeout }: { readonly timeout?: number } = {}) {
  const afterBattle = page.getByTestId("after-battle");
  await expect(afterBattle.locator('[data-state="ready"]')).toBeAttached(timeout === undefined ? {} : { timeout });
  // Where nobody fell, all of it is told without being asked for, so there may be nothing left to skip.
  await expect(async () => {
    if ((await afterBattle.getAttribute("data-phase")) !== "known") await afterBattle.getByRole("button", { name: "Skip" }).click({ timeout: ONE_CLICK });
    await expect(afterBattle).toHaveAttribute("data-phase", "known");
  }).toPass();
  return afterBattle;
}
