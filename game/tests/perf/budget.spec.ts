import { expect, test } from "../e2e/fixtures.ts";
import { baselineFor, savedBaseline } from "./baselines.ts";
import { warningAt } from "../workflowWarning.ts";
import { checkAgainstBaseline, checkAgainstBudget, checkBatched, describeChecks, describeJump, jumpsFrom, type Check } from "./limits.ts";
import { measure } from "./measure.ts";
import type { Measurement } from "./measurement.ts";
import type { PerfScenario } from "./scenario.ts";
import { BATCHED, SCENARIOS } from "./scenarios.ts";
import { describeShaders } from "./shaders.ts";

/** Where the scenario shows many of something, its draw calls against those of the same page showing few. */
async function batchingChecks(scenario: PerfScenario, measured: Measurement): Promise<Check[]> {
  const pair = BATCHED.find((candidate) => candidate.many === scenario);
  return pair ? [checkBatched(measured, await savedBaseline(pair.few.name))] : [];
}

for (const scenario of SCENARIOS) {
  test(`${scenario.name} costs no more than its baseline and the budget allow`, async ({ page }, testInfo) => {
    const { costs: measured, shaders } = await measure(page, scenario);
    const baseline = await baselineFor(scenario.name, measured, testInfo.config.updateSnapshots);
    const checks = [...checkAgainstBaseline(measured, baseline), ...checkAgainstBudget(measured, scenario.budget ?? {}), ...(await batchingChecks(scenario, measured))];

    const report = describeChecks(checks);
    // Times decide nothing (limits.ts), but are worth seeing beside the baseline's, and a jump in one is pointed out.
    const times = `frame ${measured.frameCpuMs.toFixed(2)} ms of CPU, made ready in ${measured.makingReadyMs.toFixed(0)} ms, speed test ${measured.speedTestMs.toFixed(1)} ms (baseline's ${baseline.frameCpuMs} ms, ${baseline.makingReadyMs} ms and ${baseline.speedTestMs} ms)`;
    console.log(`${scenario.name}, ${times}\n${report}`);
    if (checks.some(({ metric, passed }) => metric === "shaderPrograms" && !passed)) console.log(`${scenario.name} made these shaders:\n${describeShaders(shaders)}`);
    for (const jump of jumpsFrom(measured, baseline)) console.log(warningAt(testInfo, "A page has become much slower", `${scenario.name}, ${describeJump(jump)}`));
    await testInfo.attach("costs", { body: `${report}\n\nmeasured: ${JSON.stringify(measured, null, 2)}`, contentType: "text/plain" });
    expect(checks.filter((check) => !check.passed), report).toEqual([]);
  });
}
