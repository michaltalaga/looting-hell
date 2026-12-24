import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the camp and every building's model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 60_000;

/** A new game's camp in 3D: Mad Meg's mob in the street, the road and the gate of Hell behind it. */
export const campIn3d: PerfScenario = {
  name: "camp-3d",
  async open(page: Page) {
    await page.goto("/games?seed=1");
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.locator('[data-testid="camp-scene"][data-scene="camp"][data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
  },
};
