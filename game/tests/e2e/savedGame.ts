import type { Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

// A game further on than a test has played it: its save is changed and opened again.

/** What of a saved band the tests change. */
interface SavedBand {
  readonly missionsDone?: readonly string[];
  readonly home?: { readonly levels: Readonly<Record<string, number>> };
}

/** Has the band of the game that is open saved as this, whatever is left out as it was, and opens the game again in the camp. */
async function saveBandAs(page: Page, changed: SavedBand): Promise<void> {
  const isSaved = await page.evaluate(async (band) => {
    const game = `/api/games/${new URLSearchParams(window.location.search).get("game")}`;
    const { state } = (await (await fetch(game)).json()) as { state: { campaign: { warband: { home: { levels: object } } } } };
    const { warband } = state.campaign;
    const home = { ...warband.home, levels: { ...warband.home.levels, ...band.home?.levels } };
    const campaign = { ...state.campaign, phase: "camp", warband: { ...warband, ...band, home } };
    return (await fetch(game, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ summary: {}, state: { ...state, campaign }, steps: [] }) })).ok;
  }, changed);
  expect(isSaved).toBe(true);
  await page.reload();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
}

/** The band has done these missions. */
export const hasDone = (page: Page, missionsDone: readonly string[]) => saveBandAs(page, { missionsDone });

/** The band has a place for the relics it carries out of hell, without which no mission for one can be taken. */
export const hasReliquary = (page: Page) => saveBandAs(page, { home: { levels: { reliquary: 1 } } });
