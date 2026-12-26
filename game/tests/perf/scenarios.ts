import type { PerfScenario } from "./scenario.ts";
import { bigBattle, typicalBattle } from "./scenarios/battle.ts";
import { campIn3d, campInPixels } from "./scenarios/camp.ts";
import { missionDrawn, missionIn3d, missionInPixels } from "./scenarios/hexBattle.ts";

/** The pages the performance check measures, each in a fixed state. */
export const SCENARIOS: readonly PerfScenario[] = [typicalBattle, bigBattle, campIn3d, campInPixels, missionInPixels, missionIn3d, missionDrawn];

/**
 * Pairs of scenarios that differ only in how many of something they show. Repeated things are drawn in batches
 * (docs/engineering/performance.md), so the larger one may not need clearly more draw calls than the smaller one.
 */
export const BATCHED: readonly { readonly few: PerfScenario; readonly many: PerfScenario }[] = [{ few: typicalBattle, many: bigBattle }];
