import type { Fate } from "../../application/view/viewModel";

/** How far on the way up each fate leaves a fallen fighter, from lying (0) to standing (1): the dead stay down, the wounded sit up. */
const REACHED: Readonly<Record<Fate, number>> = { dead: 0, wounded: 0.3, scarred: 1, recovered: 1 };
/** How long the whole way up takes, in seconds. */
const WAY_UP = 1.7;
/** Somebody whose fate is awaited stirs: how far up, and how often, in seconds. */
const STIR = { reach: 0.075, every: 0.85 } as const;

/** How far up a fallen fighter is whose fate has been awaited for this many seconds: they stir and sink back, whatever is to become of them. */
export function stirring(seconds: number): number {
  return STIR.reach * Math.sin((Math.PI * seconds) / STIR.every) ** 2;
}

/** How far up a fallen fighter is this many seconds after their fate was shown, who had been `from` far up then. */
export function risen(fate: Fate, seconds: number, from: number): number {
  const way = REACHED[fate] - from;
  const step = seconds / WAY_UP;
  return Math.abs(way) <= step ? REACHED[fate] : from + Math.sign(way) * step;
}
