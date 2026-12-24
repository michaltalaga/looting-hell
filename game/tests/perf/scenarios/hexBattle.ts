import { expect, type Page } from "@playwright/test";
import { chooseMission } from "../../e2e/campPage.ts";
import type { PerfScenario } from "../scenario.ts";

/** How long the board and every model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 120_000;

/** Fixes the battlefield and who stands where: each draws at its own cost. */
const SEED = 1;

/** A new band's first mission drawn in this look, its fighters set down. */
const missionIn = (name: string, look: string): PerfScenario => ({
  name,
  async open(page: Page) {
    await page.goto(`/games?seed=${SEED}`);
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.getByTestId("camp-screen").waitFor();
    await page.goto(`${page.url()}&look=${look}&seed=${SEED}`);
    await chooseMission(page);
    // The line-up takes its fighters' pictures one after another: how many by now depends on the machine, and none is the battle's cost.
    await expect(page.locator(".picture-pending")).toHaveCount(0, { timeout: READY_TIMEOUT_MS });
    await page.evaluate(() => window.frameProbe?.forgetLoading());
    await page.getByRole("button", { name: "Start the mission" }).click();
    const battle = page.getByTestId("hex-battle");
    await battle.and(page.locator('[data-state="ready"]')).waitFor({ timeout: READY_TIMEOUT_MS });
    await page.getByRole("button", { name: "Set the rest down" }).click();
    await battle.and(page.locator('[data-state="ready"]')).waitFor({ timeout: READY_TIMEOUT_MS });
  },
});

export const missionInPixels = missionIn("hex-battle-pixel", "pixel-3");
/** The look a mission opens in. */
export const missionIn3d = missionIn("mission-3d", "3d");
