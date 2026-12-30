import type { Page } from "@playwright/test";
import { everybodyReady, skipOpening } from "../../e2e/battlePage.ts";
import { chooseRaid, setOut } from "../../e2e/campPage.ts";
import type { PerfScenario } from "../scenario.ts";

/** How long the board and every model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 120_000;

/** Fixes the battlefield and who stands where: each draws at its own cost. */
const SEED = 1;

/** A new band's first mission, as the band comes in. */
export const mission: PerfScenario = {
  name: "mission",
  async open(page: Page) {
    await page.goto(`/games?seed=${SEED}&start=ready`);
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.getByTestId("camp-screen").waitFor();
    await page.goto(`${page.url()}&seed=${SEED}`);
    await chooseRaid(page);
    // What the band before the gate took to load and draw is none of the battle's cost.
    await page.evaluate(() => window.frameProbe?.forgetLoading());
    await setOut(page).click();
    await skipOpening(page);
    await everybodyReady(page, READY_TIMEOUT_MS);
  },
};
