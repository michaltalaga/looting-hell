import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the board and every model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 120_000;

/** Fixes the battlefield and who stands where: each draws at its own cost. */
const SEED = 1;

/** A new band's battle on the hex board in pixel art, its fighters set down. */
export const hexBattle: PerfScenario = {
  name: "hex-battle-pixel",
  async open(page: Page) {
    await page.goto(`/games?seed=${SEED}`);
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.getByTestId("camp-screen").waitFor();
    await page.goto(`${page.url()}&look=pixel-3&seed=${SEED}`);
    await page.getByRole("button", { name: "Missions", exact: true }).click();
    await page.getByRole("button", { name: "Choose who goes" }).first().click();
    await page.getByRole("button", { name: "Fight on the hex board" }).click();
    const battle = page.getByTestId("hex-battle");
    await battle.and(page.locator('[data-state="ready"]')).waitFor({ timeout: READY_TIMEOUT_MS });
    await page.getByRole("button", { name: "Set the rest down" }).click();
    await battle.and(page.locator('[data-state="ready"]')).waitFor({ timeout: READY_TIMEOUT_MS });
  },
};
