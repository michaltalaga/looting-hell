import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the camp and every building's model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 60_000;

/** A new game's camp: Mad Meg's mob in the street, the road and the gate of Hell behind it. */
export const camp: PerfScenario = {
  name: "camp",
  async open(page: Page) {
    // The camp takes the pictures of its cards ahead whenever it is idle, so how much of that falls into the frames measured is up to the machine: here it never is.
    await page.addInitScript(() => (window.requestIdleCallback = () => 0));
    await page.goto("/games?seed=1&start=grown");
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.locator('[data-testid="camp-scene"][data-scene="camp"][data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
  },
};
