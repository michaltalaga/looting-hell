import type { Suite, TestCase } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import RetriedTests from "../../e2e/retriedTests.ts";

type Outcome = ReturnType<TestCase["outcome"]>;

/** The warnings shown for a run whose tests, named for how they ended, all lie at line 7 of one file. */
function warningsFor(...outcomes: Outcome[]): string[] {
  const tests = outcomes.map((outcome) => ({ outcome: () => outcome, titlePath: () => ["", "chromium-3d", `100% ${outcome}, twice`], location: { file: "/repo/game/tests/e2e/trial.spec.ts", line: 7, column: 1 } }));
  const warnings: string[] = [];
  const reporter = new RetriedTests({ root: "/repo", print: (line) => warnings.push(line) });
  reporter.onBegin(undefined, { allTests: () => tests } as unknown as Suite);
  reporter.onEnd();
  return warnings;
}

test("a test that passed only on a retry is a warning at its place", () => {
  const [warning, ...others] = warningsFor("expected", "flaky", "skipped");

  expect(others).toEqual([]);
  expect(warning).toMatch(/^::warning .*file=game\/tests\/e2e\/trial\.spec\.ts,line=7::/);
  expect(warning).toContain("flaky");
});

test("a mark that GitHub would read as its own is escaped, and the rest of the name reads as written", () => {
  const [warning] = warningsFor("flaky");

  expect(warning).toMatch(/100%25 flaky, twice$/);
});

test("tests that passed at once, failed for good or were skipped give no warning", () => {
  expect(warningsFor("expected", "unexpected", "skipped")).toEqual([]);
});
