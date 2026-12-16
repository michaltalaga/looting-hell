import type { Measurement } from "./measurement.ts";

/** The costs a scenario is held to. The speed test isn't one: it only scales the baseline's time to this machine. */
export type Metric = Exclude<keyof Measurement, "speedTestMs">;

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
  /** The baseline's value as this machine would have measured it. */
  readonly expected: (baseline: Measurement, measured: Measurement) => number;
  readonly share: number;
  readonly fixed: number;
}

/** Counts are the same on every machine, so a small rise is a real one. */
const COUNT_SHARE = 0.1;
/** Frame time varies between runs on one machine, and the speed test scales it between machines only roughly. */
const FRAME_TIME_SHARE = 0.5;
/** Below this, a frame time's rise is noise: ms. */
const FRAME_TIME_FIXED_MS = 0.5;

const sameEverywhere = (metric: Metric): BaselineRule => ({ metric, expected: (baseline) => baseline[metric], share: COUNT_SHARE, fixed: 0 });

/** The baseline's frame time, scaled by how much slower or faster this machine ran the speed test. */
const scaledFrameTime = (baseline: Measurement, measured: Measurement): number => baseline.frameCpuMs * (measured.speedTestMs / baseline.speedTestMs);

const BASELINE_RULES: readonly BaselineRule[] = [
  sameEverywhere("drawCalls"),
  sameEverywhere("triangles"),
  sameEverywhere("shaderPrograms"),
  sameEverywhere("bytesLoaded"),
  { metric: "frameCpuMs", expected: scaledFrameTime, share: FRAME_TIME_SHARE, fixed: FRAME_TIME_FIXED_MS },
];

/** Each cost against what its baseline allows on this machine. */
export function checkAgainstBaseline(measured: Measurement, baseline: Measurement): Check[] {
  return BASELINE_RULES.map((rule) => {
    const allowed = rule.expected(baseline, measured) * (1 + rule.share) + rule.fixed;
    return { metric: rule.metric, measured: measured[rule.metric], allowed, limit: "baseline", passed: measured[rule.metric] <= allowed };
  });
}

/** Each cost the budget names against its hard limit. */
export function checkAgainstBudget(measured: Measurement, budget: Budget): Check[] {
  return Object.entries(budget).map(([metric, allowed]) => {
    const value = measured[metric as Metric];
    return { metric: metric as Metric, measured: value, allowed, limit: "budget", passed: value <= allowed };
  });
}

/** One line per check, for the test's log. */
export function describeChecks(checks: readonly Check[]): string {
  return checks.map((check) => `${check.passed ? "ok  " : "FAIL"} ${check.metric}: ${round(check.measured)} (${check.limit} allows ${round(check.allowed)})`).join("\n");
}

const round = (value: number): string => (Number.isInteger(value) ? String(value) : value.toFixed(2));
