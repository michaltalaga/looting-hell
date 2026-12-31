import type { DrolleriesThere, Drollery } from "../../domain/model/drollery";
import type { RandomSource } from "../../domain/ports/randomSource";
import { chance } from "../../domain/ports/randomSource";
import type { DrolleryRule } from "../../domain/rules/drolleries";

/** The most that come and go at a time: more, and the camp would be a fair. */
export const AT_ONCE = 3;
const USUALLY_LASTS = 1;

/**
 * Each turns up by a chance of its own, a few at a time, and stays for as long as it lasts. One whose time is over is gone for
 * at least a battle, so that it is missed before it is back. Those there for good take nobody's place, and those that come with
 * another have no chance of their own.
 */
export class FewAtATime implements DrolleryRule {
  private readonly atOnce: number;

  constructor(atOnce: number) {
    this.atOnce = atOnce;
  }

  turnUp(drolleries: readonly Drollery[], { byChance }: DrolleriesThere, battles: number, random: RandomSource): readonly string[] {
    const isThere = ({ id }: Drollery) => byChance[id] !== undefined;
    const staying = drolleries.filter((drollery) => isThere(drollery) && battles - (byChance[drollery.id] ?? battles) < lastsOf(drollery));
    let places = this.atOnce - staying.filter(comesAndGoes).length;
    const coming = shuffled(drolleries.filter((drollery) => drollery.chance !== undefined && !isThere(drollery)), random).filter((drollery) => {
      if (!chance(random, drollery.chance ?? 0)) return false;
      return !comesAndGoes(drollery) || places-- > 0;
    });
    return [...staying, ...coming].map(({ id }) => id);
  }
}

const lastsOf = ({ lasts = USUALLY_LASTS }: Drollery): number => (lasts === "for-good" ? Number.POSITIVE_INFINITY : lasts);
const comesAndGoes = ({ lasts }: Drollery): boolean => lasts !== "for-good";

/** In a random order, so that none is always asked before the others while there is room. */
function shuffled<T>(items: readonly T[], random: RandomSource): readonly T[] {
  return items.map((item) => ({ item, at: random.next() })).toSorted((a, b) => a.at - b.at).map(({ item }) => item);
}
