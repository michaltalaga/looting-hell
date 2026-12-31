import type { Thrown } from "./loot";

/** When one of the finds is sold. */
export interface Sold {
  readonly find: number;
  readonly at: number;
}

/** The first of the finds is sold so long after the last has come to lie there, and each so long after the one before, or less where all of them would take longer than this, in seconds. */
const SALE = { begins: 0.7, next: 0.85, within: 6 } as const;

/** Sells what somebody has thrown down, one thing after another, those that came last first, as these lie on top. */
export function sellAll(thrown: readonly Thrown[]): readonly Sold[] {
  const byTurn = thrown.map(({ find }) => find).toReversed();
  const from = Math.max(...thrown.map(({ at }) => at)) + SALE.begins;
  const next = Math.min(SALE.next, SALE.within / Math.max(1, byTurn.length));
  return byTurn.map((find, turn) => ({ find, at: from + turn * next }));
}
