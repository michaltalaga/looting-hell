import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the board and every model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 120_000;

/** The skirmish on a fixed board, with the given number of fighters, fighting: the AI and every fighter at work. */
function fightingBattle(fighters: number): PerfScenario["open"] {
  return async (page: Page) => {
    await page.goto(`/battle.html?seed=1&terrain=street&south=landsknechts&north=mad-megs-mob&fighters=${fighters}`);
    await page.locator('.skirmish[data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
    await page.getByRole("button", { name: "Fight" }).click();
  };
}

/** A typical battle. */
export const typicalBattle: PerfScenario = { name: "battle-20-fighters", open: fightingBattle(20) };

/** A big battle, which must still fit in a 60 FPS frame: CI only reports its frame time, a machine with a graphics card judges it. */
export const bigBattle: PerfScenario = { name: "battle-100-fighters", open: fightingBattle(100) };
