import type { RandomSource } from "../../src/domain/ports/randomSource.ts";
import { rollBetween } from "../../src/domain/ports/randomSource.ts";

/** A number worked out of a limited number of tries: its best guess, and between what it nine times in ten really lies. */
export interface Ranged {
  readonly value: number;
  readonly low: number;
  readonly high: number;
}

/** How far to either side of the middle nine in ten of a bell curve lie, in its standard deviations. */
const NINE_IN_TEN = 1.645;
const LOW = 0.05;
const HIGH = 0.95;

/** The share that so many of all tries are, and between what the share of endlessly many would lie (Wilson's interval, which holds for few tries too). */
export function shareOf(count: number, all: number): Ranged {
  if (all === 0) return { value: 0, low: 0, high: 1 };
  const value = count / all;
  const z2 = NINE_IN_TEN ** 2;
  const middle = (value + z2 / (2 * all)) / (1 + z2 / all);
  const reach = (NINE_IN_TEN * Math.sqrt((value * (1 - value)) / all + z2 / (4 * all * all))) / (1 + z2 / all);
  return { value, low: Math.max(0, middle - reach), high: Math.min(1, middle + reach) };
}

export function mean(numbers: readonly number[]): number {
  return numbers.length === 0 ? 0 : sum(numbers) / numbers.length;
}

export function sum(numbers: readonly number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}

/** The number below which this share of them lie. */
export function quantile(numbers: readonly number[], share: number): number {
  const sorted = numbers.toSorted((one, other) => one - other);
  const at = share * (sorted.length - 1);
  const [below, above] = [sorted[Math.floor(at)] ?? 0, sorted[Math.ceil(at)] ?? 0];
  return below + (above - below) * (at - Math.floor(at));
}

/** As many of these as there are, each drawn by lot, so that some come up twice and others not at all: what somebody else who tried as often might have seen. */
export function drawnAnew<T>(tries: readonly T[], random: RandomSource): readonly T[] {
  return tries.map(() => tries[rollBetween(random, 0, tries.length - 1)] as T);
}

/** How sure each number is that is worked out of these: worked out again and again of as many of them drawn by lot, to see how far it strays. */
export function strays<T>(tries: readonly T[], times: number, random: RandomSource, numbersOf: (drawn: readonly T[]) => readonly number[]): readonly Pick<Ranged, "low" | "high">[] {
  const rounds = Array.from({ length: times }, () => numbersOf(drawnAnew(tries, random)));
  return (rounds[0] ?? []).map((_, at) => {
    const numbers = rounds.map((round) => round[at] ?? 0);
    return { low: quantile(numbers, LOW), high: quantile(numbers, HIGH) };
  });
}
