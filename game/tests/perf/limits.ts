import type { Measurement } from "./measurement.ts";

/**
 * The costs a scenario is held to: those that are the same on every machine. Frame time and the speed test are only
 * reported: how busy a CI machine is with other work can't be known, so a time there decides nothing (Michal, 2026-12-16).
 */
export type Metric = Exclude<keyof Measurement, "speedTestMs" | "frameCpuMs">;

/** Hard limits from docs/engineering/performance.md, checked whatever the baseline says. */
export type Budget = Partial<Record<Metric, number>>;

/** How one cost compares with what it may be. */
export interface Check {
  readonly metric: Metric;
  readonly measured: number;
  readonly allowed: number;
  readonly limit: "baseline" | "budget";
  readonly passed: boolean;
}

/** How far a cost may rise above its baseline: a share of the baseline, plus a fixed amount in the cost's own unit. */
interface BaselineRule {
  readonly metric: Metric;
  readonly share: number;
  readonly fixed: number;
}

/** Counts are the same on every machine, so a small rise is a real one. */
const COUNT_SHARE = 0.1;
/** The engine compiles a material again when what it depends on arrives after it, so the battle links 15 to 17 programs from run to run. */
const SHADER_PROGRAMS_FIXED = 3;
const count = (metric: Metric): BaselineRule => ({ metric, share: COUNT_SHARE, fixed: 0 });

const BASELINE_RULES: readonly BaselineRule[] = [
  count("drawCalls"),
  count("triangles"),
  { metric: "shaderPrograms", share: COUNT_SHARE, fixed: SHADER_PROGRAMS_FIXED },
  count("bytesLoaded"),
];

/** Each cost against what its baseline allows. */
export function checkAgainstBaseline(measured: Measurement, baseline: Measurement): Check[] {
  return BASELINE_RULES.map(({ metric, share, fixed }) => {
    const allowed = baseline[metric] * (1 + share) + fixed;
    return { metric, measured: measured[metric], allowed, limit: "baseline", passed: measured[metric] <= allowed };
  });
}

/** Each cost the budget names against its hard limit. */
export function checkAgainstBudget(measured: Measurement, budget: Budget): Check[] {
  return Object.entries(budget).map(([name, allowed]) => {
    const metric = name as Metric;
    return { metric, measured: measured[metric], allowed, limit: "budget", passed: measured[metric] <= allowed };
  });
}

/** Draw calls of a page that shows many of something against one that shows few: batched drawing makes them about equal. */
export function checkBatched(many: Measurement, few: Measurement): Check {
  const allowed = few.drawCalls * (1 + COUNT_SHARE);
  return { metric: "drawCalls", measured: many.drawCalls, allowed, limit: "budget", passed: many.drawCalls <= allowed };
}

/** One line per check, for the test's log. */
export function describeChecks(checks: readonly Check[]): string {
  return checks.map((check) => `${check.passed ? "ok  " : "FAIL"} ${check.metric}: ${round(check.measured)} (${check.limit} allows ${round(check.allowed)})`).join("\n");
}

const round = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(2));
