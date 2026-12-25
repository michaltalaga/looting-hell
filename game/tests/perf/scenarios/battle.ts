import type { Page } from "@playwright/test";
import { skipOpening } from "../../e2e/battlePage.ts";
import type { PerfScenario } from "../scenario.ts";

/** How long the board and every model may take to show, drawn on the CPU. */
const READY_TIMEOUT_MS = 120_000;

/** The trial battle as it opens, in ordinary 3D and grimdark, in a fixed place, with this many fighters a side set down. */
const battleOf = (fightersASide: number): PerfScenario => ({
  name: `battle-${fightersASide}-a-side`,
  async open(page: Page) {
    await page.goto(`/trial?seed=1&place=town-street&mood=grimdark&look=3d&fighters=${fightersASide}`);
    const ready = page.getByTestId("hex-battle").and(page.locator('[data-state="ready"]'));
    await skipOpening(page);
    await page.getByRole("button", { name: "Set the rest down" }).click();
    await ready.waitFor({ timeout: READY_TIMEOUT_MS });
  },
});

/** A typical battle, with every figure there is on the board. */
export const typicalBattle = battleOf(20);

/** A battle several times its size, which must still fit in a 60 FPS frame: CI only reports its frame time, a machine with a graphics card judges it. */
export const bigBattle = battleOf(50);
