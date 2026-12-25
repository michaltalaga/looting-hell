import { fileURLToPath } from "node:url";
import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

// What the battle's browser tests share.

/** How long the board and its fighters may take to show: drawn on the CPU, as in CI, a board takes seconds. */
export const DRAWN = { timeout: 90_000 };

/** How a battle's screenshots are compared: by layout only, with the 3D board, the letters and the UI kit's pictures left out. Drawn on the CPU, taking one takes seconds. */
export const LAYOUT_ONLY = { threshold: 0.6, stylePath: ["kitPieces.css", "layoutOnly.css"].map((file) => fileURLToPath(new URL(file, import.meta.url))), timeout: 60_000 };

/** Waits for a battle that is opening to be ready, skipping its splash by a key as a player may, which leaves the panels and the board to the player. */
export async function skipOpening(page: Page): Promise<Locator> {
  const battle = page.getByTestId("hex-battle");
  await battle.waitFor(DRAWN);
  await page.keyboard.press("Escape");
  await expect(battle).toHaveAttribute("data-opening", "over", DRAWN);
  await expect(page.getByTestId("battle-opening")).toHaveCount(0, DRAWN);
  await expect(battle).toHaveAttribute("data-state", "ready", DRAWN);
  return battle;
}

/** Sets the whole band down, and waits until everybody who fights, the enemies not yet seen too, is ready to be shown: the battle has nothing left to load then. */
export async function setBandDown(page: Page, timeout = DRAWN.timeout): Promise<void> {
  const battle = page.getByTestId("hex-battle");
  await page.getByRole("button", { name: "Set the rest down" }).click();
  await battle.and(page.locator('[data-state="ready"]:not([data-expecting])')).waitFor({ timeout });
}
