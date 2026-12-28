import type { Ranged } from "./numbers/ranges.ts";

/** What a number about the game is to be, as Michal wants it: anywhere between these. */
export interface Target {
  readonly least: number;
  readonly most: number;
}

/**
 * What the economy is to be like for somebody who plays sensibly (agreed with Michal, 2026-12-28): about one campaign in five goes
 * broke, and there is always something the band can't afford yet. How far from that is still well is Claude's call.
 */
export const TARGETS = {
  /** The share of campaigns that go broke: that keep owing wages, or have nobody left to send. */
  broke: { least: 0.1, most: 0.3 },
  /** On how many of all missions a band sets out with something still too dear for it. */
  wanting: { least: 0.9, most: 1 },
} as const satisfies Readonly<Record<string, Target>>;

/** How a number lies to its target: "unsure" where too few tries leave it open. */
export type Judgement = "below" | "within" | "above" | "unsure";

export function judged({ value, low, high }: Ranged, { least, most }: Target): Judgement {
  if (high < least) return "below";
  if (low > most) return "above";
  return value >= least && value <= most ? "within" : "unsure";
}
