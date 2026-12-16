import type { Page } from "@playwright/test";
import type { Budget } from "./limits.ts";

/** A page in a fixed state whose costs the performance check measures and holds to a baseline. */
export interface PerfScenario {
  /** Names the scenario in the test's title and its baseline's file. */
  readonly name: string;
  /** Opens the page and resolves once everything it shows is loaded and drawn. */
  open(page: Page): Promise<void>;
  /** Hard limits from docs/engineering/performance.md that this scenario must also keep. */
  readonly budget?: Budget;
}
