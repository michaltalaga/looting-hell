import type { Page } from "@playwright/test";
import type { PerfScenario } from "../scenario.ts";

/** How long the camp and every building's model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 60_000;
/** Where the browser keeps the look the camp was last drawn in. */
const LOOK_SETTING = "looting-hell.camp-style";

/** A new game's camp drawn in this look: Mad Meg's mob in the street, the road and the gate of Hell behind it. */
const campIn = (name: string, look: string): PerfScenario => ({
  name,
  async open(page: Page) {
    await page.goto("/games?seed=1");
    await page.evaluate(([setting, chosen]) => window.localStorage.setItem(setting, chosen), [LOOK_SETTING, look] as const);
    await page.getByRole("button", { name: "New game" }).click();
    await page.getByRole("button", { name: "Lead Mad Meg's mob" }).click();
    await page.locator('[data-testid="camp-scene"][data-scene="camp"][data-state="ready"]').waitFor({ timeout: READY_TIMEOUT_MS });
  },
});

export const campIn3d = campIn("camp-3d", "3d");
export const campInPixels = campIn("camp-pixel", "pixel-3");
