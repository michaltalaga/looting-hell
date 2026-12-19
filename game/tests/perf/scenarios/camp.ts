import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the camp and every building's model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 60_000;

/** A new game's camp in 3D: Mad Meg's mob, every building's model made, the band round the fire. */
export const campIn3d: PerfScenario = {
  name: "camp-3d",
  async open(page: Page) {
    await page.goto("/games?seed=1");
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.getByTestId("camp-screen").waitFor();
    await page.goto(`${page.url()}&camp=3d`);
    await page.locator('[data-testid="camp-scene"][data-scene="3d"][data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
  },
};
