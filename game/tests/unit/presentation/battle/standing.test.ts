import { describe, expect, it } from "vitest";
import { heldRow, paceOf, roundLasts, roundRow, standingRound } from "../../../../src/presentation/battle/babylon/standing";

const RATE = 10;
/** Clips of so many seconds each, one after another in the animation texture. */
function clipsOf(seconds: Readonly<Record<string, number>>) {
  let start = 0;
  return new Map(
    Object.entries(seconds).map(([name, lasts]) => {
      const clip = { start, end: start + lasts * RATE, rate: RATE };
      start = clip.end + 1;
      return [name, clip] as const;
    }),
  );
}
describe("standing about", () => {
  it("is breathing, with each other thing the body can do between breaths", () => {
    const clips = clipsOf({ walk: 1, "idle-look": 5, idle: 2, "idle-shift": 4 });
    const round = standingRound(clips);
    const names = round.map((clip) => [...clips].find(([, other]) => other === clip)?.[0]);
    expect(names).toEqual(["idle", "idle-shift", "idle", "idle-look"]);
    expect(roundLasts(round)).toBe(2 + 4 + 2 + 5);
  });

  it("is breathing alone for a body that can do nothing else, and the first thing it can do for one that can't breathe", () => {
    const breather = clipsOf({ walk: 1, idle: 2 });
    expect(standingRound(breather)).toEqual([breather.get("idle")]);
    const talker = clipsOf({ talk: 3 });
    expect(standingRound(talker)).toEqual([talker.get("talk")]);
    expect(standingRound(new Map())).toEqual([]);
  });

  it("goes through its clips one after another, and begins again", () => {
    const clips = clipsOf({ idle: 2, "idle-shift": 4 });
    const round = standingRound(clips);
    const shift = clips.get("idle-shift")!;
    expect(roundRow(round, 0)).toBe(0);
    expect(roundRow(round, 1.05)).toBe(RATE);
    expect(roundRow(round, 2.05)).toBe(shift.start);
    expect(roundRow(round, 5.95)).toBe(shift.end - 1);
    expect(roundRow(round, 6.05)).toBe(0);
    expect(roundRow([], 3)).toBe(0);
  });

  it("may be held still, from its first row to its last", () => {
    const [clip] = standingRound(clipsOf({ walk: 1, talk: 3 }));
    expect(heldRow([clip!], 0)).toBe(clip!.start);
    expect(heldRow([clip!], 1)).toBe(clip!.end);
  });
});

describe("the pace of a fighter", () => {
  it("is its own, always the same and never far from the one made", () => {
    const band = Array.from({ length: 15 }, (_, index) => `wb-k3x9-f${index + 1}`);
    const paces = band.map(paceOf);
    expect(new Set(paces).size).toBe(15);
    expect(paces).toEqual(band.map(paceOf));
    expect(Math.min(...paces)).toBeGreaterThan(0.8);
    expect(Math.max(...paces)).toBeLessThan(1.2);
  });
});
