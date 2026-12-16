import { expect, test } from "../e2e/fixtures.ts";
import { baselineFor, savedBaseline } from "./baselines.ts";
import { checkAgainstBaseline, checkAgainstBudget, checkBatched, describeChecks, type Check } from "./limits.ts";
import { measure } from "./measure.ts";
import type { Measurement } from "./measurement.ts";
import type { PerfScenario } from "./scenario.ts";
import { BATCHED, SCENARIOS } from "./scenarios.ts";

/** Where the scenario shows many of something, its draw calls against those of the same page showing few. */
async function batchingChecks(scenario: PerfScenario, measured: Measurement): Promise<Check[]> {
  const pair = BATCHED.find((candidate) => candidate.many === scenario);
  return pair ? [checkBatched(measured, await savedBaseline(pair.few.name))] : [];
}

for (const scenario of SCENARIOS) {
  test(`${scenario.name} costs no more than its baseline and the budget allow`, async ({ page }, testInfo) => {
    const measured = await measure(page, scenario);
    const baseline = await baselineFor(scenario.name, measured, testInfo.config.updateSnapshots);
    const checks = [...checkAgainstBaseline(measured, baseline), ...checkAgainstBudget(measured, scenario.budget ?? {}, baseline), ...(await batchingChecks(scenario, measured))];

    const report = describeChecks(checks);
    console.log(`${scenario.name}, speed test ${measured.speedTestMs} ms (baseline's ${baseline.speedTestMs} ms)\n${report}`);
    await testInfo.attach("costs", { body: `${report}\n\nmeasured: ${JSON.stringify(measured, null, 2)}`, contentType: "text/plain" });
    expect(checks.filter((check) => !check.passed), report).toEqual([]);
  });
}
