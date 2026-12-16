import type { PerfScenario } from "./scenario.ts";

/** The pages the performance check measures, each in a fixed state. */
export const SCENARIOS: readonly PerfScenario[] = [];

/**
 * Pairs of scenarios that differ only in how many of something they show. Repeated things are drawn in batches
 * (docs/engineering/performance.md), so the larger one may not need clearly more draw calls than the smaller one.
 */
export const BATCHED: readonly { readonly few: PerfScenario; readonly many: PerfScenario }[] = [];
