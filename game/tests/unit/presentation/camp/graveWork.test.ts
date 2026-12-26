import { describe, expect, it } from "vitest";
import { FILLED, heapOf, holeOf, isCovered, isHeaped, looseOf, lumpAt, settingOf, moundOf, OPEN, rimOf, UNTOUCHED } from "../../../../src/presentation/camp/road/graveWork";
import type { GraveWork, Lump } from "../../../../src/presentation/camp/road/graveWork";

/** As the models have it: lumps in the hole, and strips of the ground over it. */
const [LUMPS, STRIPS] = [12, 4];
const STEP = 0.02;
const upTo = (all: number) => Array.from({ length: Math.round(all / STEP) + 1 }, (_, step) => step * STEP);
const DIGGING: readonly GraveWork[] = upTo(OPEN.dug).map((dug) => ({ dug, filled: 0 }));
const FILLING: readonly GraveWork[] = upTo(FILLED.filled).map((filled) => ({ dug: OPEN.dug, filled }));
const lumpsAt = (work: GraveWork) => Array.from({ length: LUMPS }, (_, nth) => lumpAt(work, nth, LUMPS));
const isInHole = ({ from, to, gone, size }: Lump) => from === "hole" && (to === "hole" || gone === 0) && size > 0.9;
/** How many lumps lie in the hole. */
const inHole = (work: GraveWork) => lumpsAt(work).filter(isInHole).length;
const rises = (numbers: readonly number[]) => numbers.every((number, index) => index === 0 || number >= (numbers[index - 1] as number) - 1e-9);

describe("digging a grave", () => {
  it("takes the earth out of it from the top down and heaps it up beside it, a spadeful at a time", () => {
    expect([inHole(UNTOUCHED), heapOf(UNTOUCHED)]).toEqual([LUMPS, 0]);
    expect([inHole(OPEN), heapOf(OPEN)]).toEqual([0, 1]);
    expect(rises(DIGGING.map((work) => -inHole(work)))).toBe(true);
    expect(rises(DIGGING.map(heapOf))).toBe(true);
    // The topmost go first, and never more at once than lie on a spade.
    const half = lumpsAt({ dug: OPEN.dug / 2, filled: 0 }).map(isInHole);
    expect(half).toEqual(half.map((_, nth) => nth < LUMPS / 2));
    for (const work of DIGGING) expect(lumpsAt(work).filter((lump) => lump.size > 0 && !isInHole(lump)).length).toBeLessThanOrEqual(LUMPS / OPEN.dug);
  });

  it("opens the ground only where the earth under it is on its way out", () => {
    expect([holeOf(UNTOUCHED, STRIPS, LUMPS), holeOf(OPEN, STRIPS, LUMPS)]).toEqual([0, 1]);
    expect(rises(DIGGING.map((work) => holeOf(work, STRIPS, LUMPS)))).toBe(true);
    for (const work of DIGGING) expect(holeOf(work, STRIPS, LUMPS) * STRIPS).toBeLessThanOrEqual(LUMPS - inHole(work));
  });
});

describe("filling a grave in", () => {
  it("throws the earth back from the heap, covers whoever lies there before a mound rises, and only then puts up what marks it", () => {
    expect(rises(FILLING.filter((work) => !isCovered(work)).map(inHole))).toBe(true);
    expect(rises(FILLING.map((work) => -heapOf(work)))).toBe(true);
    for (const work of FILLING) {
      if (!isCovered(work)) expect(moundOf(work)).toBe(0);
      // Those thrown on the mound are the lowest ones over again: who looks into the hole sees the topmost.
      else expect(lumpsAt(work).slice(-STRIPS).every(isInHole)).toBe(true);
      if (!isHeaped(work)) expect(settingOf(work)).toBe(0);
      // The ground closes once the mound lies over it.
      if (holeOf(work, STRIPS, LUMPS) < 1) expect(moundOf(work)).toBeGreaterThan(0.95);
    }
    expect([heapOf(FILLED), moundOf(FILLED), settingOf(FILLED), rimOf(FILLED), looseOf(FILLED, 1)]).toEqual([0, 1, 1, 0, 0]);
  });

  it("throws every lump in an arc from the spade, and has none jump", () => {
    for (let nth = 0; nth < LUMPS; nth += 1) {
      for (const way of [DIGGING, FILLING]) {
        const lumps = way.map((work) => lumpAt(work, nth, LUMPS));
        expect(lumps.some(({ flies }) => flies)).toBe(true);
        for (const [index, lump] of lumps.entries()) {
          const before = lumps[index - 1];
          if (before && before.from === lump.from && before.to === lump.to) expect(Math.abs(lump.gone - before.gone)).toBeLessThan(0.3);
          if (before && before.size > 0 && lump.size > 0) expect(Math.abs(lump.size - before.size)).toBeLessThan(0.35);
        }
      }
    }
  });
});
