import { expect, test } from "../e2e/fixtures.ts";
import { baselineFor } from "./baselines.ts";
import { checkAgainstBaseline, checkAgainstBudget, describeChecks } from "./limits.ts";
import { measure } from "./measure.ts";
import { SCENARIOS } from "./scenarios.ts";

for (const scenario of SCENARIOS) {
  test(`${scenario.name} costs no more than its baseline and the budget allow`, async ({ page }, testInfo) => {
    const measured = await measure(page, scenario);
    const baseline = await baselineFor(scenario.name, measured, testInfo.config.updateSnapshots);
    const checks = [...checkAgainstBaseline(measured, baseline), ...checkAgainstBudget(measured, scenario.budget ?? {})];

    const report = describeChecks(checks);
    console.log(`${scenario.name}\n${report}`);
    await testInfo.attach("costs", { body: `${report}\n\nmeasured: ${JSON.stringify(measured, null, 2)}`, contentType: "text/plain" });
    expect(checks.filter((check) => !check.passed), report).toEqual([]);
  });
}
