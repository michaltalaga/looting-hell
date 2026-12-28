import type { Payment } from "../afterBattleView";
import type { Throw } from "./member";

/** What somebody lets go of over the chest: which of what they pay with, by its place there, and how much of all of that it is, from 0 to 1. */
export interface Dropped extends Throw {
  readonly payment: number;
  readonly share: number;
}

/**
 * Shares what is paid out among the times a hand opens. Pieces that can be told apart, such as relics, go into the last throws,
 * one a throw as far as they last, so that they lie on top of the coin, which fills all the others.
 */
export function shareOut(pay: readonly Pick<Payment, "pieces" | "isCoin">[], throws: readonly Throw[]): readonly Dropped[] {
  const kinds = pay.map((kind, payment) => ({ ...kind, payment }));
  const pieces = kinds.filter(({ isCoin }) => !isCoin).flatMap(({ payment, pieces: count }) => Array.from({ length: count }, () => ({ payment, share: 1 / count })));
  const coin = kinds.filter(({ isCoin }) => isCoin);
  if (throws.length === 0) return [];
  // One throw at least is left for coin, where there is any.
  const forPieces = throws.slice(-Math.max(1, Math.min(pieces.length, throws.length - (coin.length > 0 ? 1 : 0))));
  const forCoin = pieces.length === 0 ? throws : throws.slice(0, throws.length - forPieces.length);
  const thrown = pieces.map((piece, index) => ({ ...piece, ...(forPieces[index % forPieces.length] as Throw) }));
  const poured = coin.flatMap(({ payment }, kind) => {
    const mine = forCoin.filter((_, index) => index % coin.length === kind % Math.max(1, Math.min(coin.length, forCoin.length)));
    return mine.map((each) => ({ ...each, payment, share: 1 / mine.length }));
  });
  return [...poured, ...thrown].toSorted((a, b) => a.at - b.at);
}
