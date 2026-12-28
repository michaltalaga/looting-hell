import type { Thrown } from "./bringing";

/** When one of the finds is sold. */
export interface Sold {
  readonly find: number;
  readonly at: number;
}

/** The first of the finds is sold so long after the last has come to lie there, and each so long after the one before, or less where all of them would take longer than this, in seconds. */
const SALE = { begins: 0.7, next: 0.85, within: 9 } as const;

/** Sells the finds one after another, those that came last first, as these lie on top. `lying`: those that lay there from the beginning. */
export function sellAll(lying: readonly number[], thrown: readonly Thrown[], now: number): readonly Sold[] {
  const byTurn = [...lying, ...thrown.map(({ find }) => find)].toReversed();
  const from = Math.max(now, ...thrown.map(({ at }) => at)) + SALE.begins;
  const next = Math.min(SALE.next, SALE.within / Math.max(1, byTurn.length));
  return byTurn.map((find, turn) => ({ find, at: from + turn * next }));
}
