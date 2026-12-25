import type { Spoil } from "../afterBattleView";
import type { Throw } from "./troupe";

/** What somebody lets go of over the chest: which kind of loot, and how much of all of that kind it is, from 0 to 1. */
export interface Dropped extends Throw {
  readonly spoil: number;
  readonly share: number;
}

/**
 * Shares the loot out among everybody's pockets. Pieces that can be told apart, such as relics, go into the last throws,
 * one a throw as far as they last, so that they lie on top of the coin, which fills all the others.
 */
export function shareOut(loot: readonly Spoil[], throws: readonly Throw[], isCoin: (lootId: string) => boolean): readonly Dropped[] {
  const kinds = loot.map((spoil, index) => ({ ...spoil, spoil: index }));
  const pieces = kinds.filter(({ lootId }) => !isCoin(lootId)).flatMap(({ spoil, pieces: count }) => Array.from({ length: count }, () => ({ spoil, share: 1 / count })));
  const coin = kinds.filter(({ lootId }) => isCoin(lootId));
  if (throws.length === 0) return [];
  // One throw at least is left for coin, where there is any.
  const forPieces = throws.slice(-Math.max(1, Math.min(pieces.length, throws.length - (coin.length > 0 ? 1 : 0))));
  const forCoin = pieces.length === 0 ? throws : throws.slice(0, throws.length - forPieces.length);
  const thrown = pieces.map((piece, index) => ({ ...piece, ...(forPieces[index % forPieces.length] as Throw) }));
  const poured = coin.flatMap(({ spoil }, kind) => {
    const mine = forCoin.filter((_, index) => index % coin.length === kind % Math.max(1, Math.min(coin.length, forCoin.length)));
    return mine.map((each) => ({ ...each, spoil, share: 1 / mine.length }));
  });
  return [...poured, ...thrown].toSorted((a, b) => a.at - b.at);
}
