import type { Measurement } from "./measurement.ts";

/** The costs a scenario is held to. The speed test isn't one: it only scales the baseline's time to this machine. */
export type Metric = Exclude<keyof Measurement, "speedTestMs">;

/**
 * Hard limits from docs/engineering/performance.md, checked whatever the baseline says. A time limit holds on a
 * typical CI machine, and is scaled to the measuring machine by how long the speed test took there.
 */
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
/**
 * Frame time varies by a fifth between runs on one machine, and the speed test scales it between machines only
 * roughly: CI's frames took 0.75 to 1.4 times a cloud session's, scaled. So only a frame that takes twice its
 * baseline's time fails.
 */
const FRAME_TIME_SHARE = 1;
/** Below this, a frame time's rise is noise: ms. */
const FRAME_TIME_FIXED_MS = 0.5;

const count = (metric: Metric): BaselineRule => ({ metric, share: COUNT_SHARE, fixed: 0 });

const BASELINE_RULES: readonly BaselineRule[] = [
  count("drawCalls"),
  count("triangles"),
  { metric: "shaderPrograms", share: COUNT_SHARE, fixed: SHADER_PROGRAMS_FIXED },
  count("bytesLoaded"),
  { metric: "frameCpuMs", share: FRAME_TIME_SHARE, fixed: FRAME_TIME_FIXED_MS },
];

/** What a cost from the baseline's machine is on the measuring one: a time scales with how long the speed test took; a count is the same everywhere. */
function onThisMachine(metric: Metric, value: number, measured: Measurement, baseline: Measurement): number {
  return metric === "frameCpuMs" ? value * (measured.speedTestMs / baseline.speedTestMs) : value;
}

/** Each cost against what its baseline allows on this machine. */
export function checkAgainstBaseline(measured: Measurement, baseline: Measurement): Check[] {
  return BASELINE_RULES.map(({ metric, share, fixed }) => {
    const allowed = onThisMachine(metric, baseline[metric], measured, baseline) * (1 + share) + fixed;
    return { metric, measured: measured[metric], allowed, limit: "baseline", passed: measured[metric] <= allowed };
  });
}

/**
 * The speed test's time on a typical CI machine, in ms: 14.3 to 14.8 on four of five runs (2026-12-16), 17.1 on a
 * slower one. A frame's time in CI is close to the same share of it on every run: 0.93 to 1.04 for 100 fighters.
 */
const CI_SPEED_TEST_MS = 14.5;

/** Each cost the budget names against its hard limit on this machine. */
export function checkAgainstBudget(measured: Measurement, budget: Budget): Check[] {
  return Object.entries(budget).map(([name, limit]) => {
    const metric = name as Metric;
    const allowed = metric === "frameCpuMs" ? limit * (measured.speedTestMs / CI_SPEED_TEST_MS) : limit;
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
