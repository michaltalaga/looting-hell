import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { expect } from "./fixtures.ts";
import type { CampView } from "./newGame.ts";

// What the camp's browser tests share: its parts on the page, the cards they open, and how its screenshots are compared.

/**
 * The camp in its UI kit, compared by layout: where each piece sits and how wide its edges are, the painted
 * pictures and the 3D drawing left out (only the windows, plates and buttons laid over them are compared).
 */
export const KIT_LAYOUT = { threshold: 0.6, fullPage: true, stylePath: ["kitLayout.css", "artHidden.css"].map((file) => fileURLToPath(new URL(file, import.meta.url))) };

export const funds = (page: Page) => page.getByTestId("funds");
/** The view of the camp that shows: the others wait hidden once they have been looked at. */
export const scene = (page: Page) => page.locator('[data-testid="camp-scene"]:not([hidden])');
export const card = (page: Page, id: string) => page.locator(`[data-improvement="${id}"]`);

/** Turns the camp to one of its views, unless it shows already. */
export async function turnTo(page: Page, view: CampView) {
  const chosen = page.locator(`[data-option="${view}"]`);
  if ((await chosen.getAttribute("aria-pressed")) !== "true") await chosen.click();
  await expect(scene(page)).toHaveAttribute("data-scene", view);
}

/** The whole band side by side, one card for each fighter. */
export async function band(page: Page) {
  await turnTo(page, "band");
  return scene(page).locator("[data-fighter]");
}

/** Opens a building's card by clicking it among the buildings, unless it is open already. */
export async function building(page: Page, id: string) {
  if (!(await card(page, id).isVisible())) {
    await turnTo(page, "buildings");
    // The view may open on this very building.
    if (!(await card(page, id).isVisible())) await scene(page).locator(`[data-plot="${id}"]`).click();
  }
  await expect(card(page, id)).toBeVisible();
  return card(page, id);
}

/** Opens the card of hires by clicking the free place in the band, unless it is open already. */
export async function hires(page: Page) {
  const hireCard = page.getByRole("article", { name: "Hire" });
  if (!(await hireCard.isVisible())) {
    await turnTo(page, "band");
    await scene(page).locator(".camp-hire").click();
  }
  await expect(hireCard).toBeVisible();
  return hireCard;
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
  if (!(await board.isVisible())) {
    await page.locator('[data-option="camp"]').click();
    await page.getByTestId("camp-screen").getByRole("button", { name: /^(Mission board|Missions)$/ }).click();
  }
  await expect(board).toBeVisible();
  return board;
}

/** Takes a mission's parchment off the board, the first unless named, to pick who goes. */
export async function takeMission(page: Page, name?: string) {
  const board = await missions(page);
  const mission = name ? board.locator("[data-mission]").filter({ hasText: name }) : board.locator("[data-mission]").first();
  await mission.getByRole("button", { name: "Choose who goes" }).click();
  await expect(page.getByTestId("muster-screen")).toBeVisible();
}

/** The band's cards where a team is picked: pressed for those who go. */
export const lineUp = (page: Page) => page.getByTestId("muster-screen").locator(".line-up-card");

/** Takes a mission off the board and sends everyone fit on it. */
export async function chooseMission(page: Page, name?: string) {
  await takeMission(page, name);
  for (const fighter of await lineUp(page).all()) {
    const stays = (await fighter.getAttribute("aria-pressed")) === "false";
    if (stays && await fighter.isEnabled()) await fighter.click();
  }
  await expect(page.getByRole("button", { name: "Start the mission" })).toBeEnabled();
}

/** After a battle: learns every fallen fighter's fate at once and goes on to what the battle brought. */
export async function learnFates(page: Page, { timeout }: { readonly timeout?: number } = {}) {
  const afterBattle = page.getByTestId("after-battle");
  await expect(afterBattle).toHaveAttribute("data-phase", /choosing|known/, timeout === undefined ? {} : { timeout });
  if ((await afterBattle.getAttribute("data-phase")) === "choosing") await afterBattle.getByRole("button", { name: "Tell me all of them" }).click();
  await afterBattle.getByRole("button", { name: "Count the loot" }).click();
  await expect(page.getByTestId("aftermath-screen")).toBeVisible();
}
