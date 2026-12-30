import { describe, expect, it } from "vitest";
import type { Deed } from "../../../../../src/presentation/camp/onFoot/deeds";
import { crossingOut, measuring, writingDown } from "../../../../../src/presentation/muster/measuring/measuringMoves";

/** What comes of a deed from its beginning to its end, in order. */
const allOf = (deed: Deed) => {
  for (const { so } of deed.turns) so({ x: 0, z: 0, turn: 0 });
};
/** How far down his ledger is at each moment of it, in shares of the move that lowers it. */
const lowIn = (deed: Deed) => Array.from({ length: 200 }, (_, index) => deed.at((index / 199) * deed.takes).pose?.over?.[0]?.at ?? 0);

describe("The Undertaker's moves", () => {
  it("set the stick down before he knows how long somebody is, and the quill runs before a name is down or struck out", () => {
    const told: string[] = [];
    const tells = (what: string) => () => told.push(what);
    allOf(measuring(() => 1.7, tells("stick"), tells("known")));
    expect(told).toEqual(["stick", "known"]);
    for (const [deed, end] of [[writingDown(tells("quill"), tells("written")), "written"], [crossingOut(tells("quill"), tells("struck")), "struck"]] as const) {
      told.length = 0;
      allOf(deed);
      expect(told.at(-1)).toBe(end);
      expect(new Set(told.slice(0, -1))).toEqual(new Set(["quill"]));
      expect(deed.turns.map(({ after }) => after)).toEqual(deed.turns.map(({ after }) => after).toSorted((one, other) => one - other));
      expect(deed.turns.at(-1)!.after).toBeLessThan(deed.takes);
    }
  });

  it("bring the ledger down further onto somebody short than onto somebody tall", () => {
    const [short, tall] = [1.6, 1.9].map((crown) => Math.max(...lowIn(measuring(() => crown, () => {}, () => {}))));
    expect(short).toBeGreaterThan(tall!);
    expect(tall).toBeGreaterThan(0);
    expect(short).toBeLessThanOrEqual(1);
  });

  it("have it go up and down with the head it lies on", () => {
    let crown = 1.7;
    const deed = measuring(() => crown, () => {}, () => {});
    const lies = deed.turns.at(-1)!.after;
    const lowWith = (height: number) => {
      crown = height;
      return deed.at(lies).pose!.over![0]!.at!;
    };
    expect(lowWith(1.75)).toBeLessThan(lowWith(1.7));
    expect(lowWith(1.65)).toBeGreaterThan(lowWith(1.7));
  });

  it("take it off the head as high as it began before it is taken away", () => {
    const deed = measuring(() => 1.7, () => {}, () => {});
    const ledger = Array.from({ length: 200 }, (_, index) => deed.at((index / 199) * deed.takes).pose!.over![0]!);
    const isTakenAway = ledger.slice(150).filter(({ share }) => share! < 1);
    expect(isTakenAway.length).toBeGreaterThan(0);
    expect(Math.max(...isTakenAway.map(({ at }) => at!))).toBeCloseTo(0, 5);
  });
});
