import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the camp and every building's model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 60_000;
/** Where the browser keeps the look the player chose for the game. */
const LOOK_SETTING = "looting-hell.look";

/** A new game's camp drawn in this look: Mad Meg's mob in the street, the road and the gate of Hell behind it. */
const campIn = (name: string, look: string): PerfScenario => ({
  name,
  async open(page: Page) {
    // The camp takes the pictures of its cards ahead whenever it is idle, so how much of that falls into the frames measured is up to the machine: here it never is.
    await page.addInitScript(() => (window.requestIdleCallback = () => 0));
    await page.goto("/games?seed=1&start=ready");
    await page.evaluate(([setting, chosen]) => window.localStorage.setItem(setting, chosen), [LOOK_SETTING, look] as const);
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.locator('[data-testid="camp-scene"][data-scene="camp"][data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
  },
});

export const campIn3d = campIn("camp-3d", "3d");
export const campInPixels = campIn("camp-pixel", "pixel-2");
