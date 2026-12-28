/** All randomness goes through this, so tests and the server can make it repeatable. */
export interface RandomSource {
  /** A number from 0 (inclusive) to 1 (exclusive). */
  next(): number;
}

/** Randomness that can be put back to where it stood, and then rolls the same again. */
export interface RepeatableRandom extends RandomSource {
  /** Where its numbers stand now, as a whole number. */
  position: number;
}

/** A whole number from min to max, both included. */
export function rollBetween(random: RandomSource, min: number, max: number): number {
  return min + Math.floor(random.next() * (max - min + 1));
}

export function pickFrom<T>(random: RandomSource, items: readonly T[]): T {
  if (items.length === 0) throw new Error("Can't pick from an empty list");
  return items[rollBetween(random, 0, items.length - 1)] as T;
}

/** One of these, each as much likelier than another as it weighs more. */
export function pickWeighted<T extends { readonly weight: number }>(random: RandomSource, items: readonly T[]): T {
  let left = random.next() * items.reduce((sum, { weight }) => sum + weight, 0);
  const picked = items.find(({ weight }) => (left -= weight) < 0) ?? items.at(-1);
  if (!picked) throw new Error("Can't pick from an empty list");
  return picked;
}

/** True with the given probability (0 to 1). */
export function chance(random: RandomSource, probability: number): boolean {
  return random.next() < probability;
}
