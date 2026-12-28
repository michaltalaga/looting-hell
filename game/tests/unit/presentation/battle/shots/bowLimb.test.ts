import { describe, expect, it } from "vitest";
import { BENDS, BowLimb, JOINTS } from "../../../../../src/presentation/battle/babylon/shots/bowLimb";
import { spotIn } from "../../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../../src/presentation/space/vector3";
import { isThere } from "../../../support/alike";

const [ROOT, TIP] = [new Vector3(0, 0.1, 0), new Vector3(0, 0.8, -0.1)];
const LONG = Vector3.Distance(ROOT, TIP);
const BACK = new Vector3(0, 0, -1);
const limb = new BowLimb(ROOT, TIP, BACK);
/** Where its joints are in a bend, from its root to its tip. */
const lineIn = (bend: number) => limb.jointsIn(bend).map((joint, index) => spotIn(Vector3.Lerp(ROOT, TIP, index / (JOINTS - 1)), joint));
/** How far each of its stretches between two joints turns from the one before, in radians. */
const turnsIn = (bend: number) => {
  const line = lineIn(bend);
  const ways = line.slice(1).map((at, index) => at.subtract(line[index]!).normalize());
  return ways.slice(1).map((way, index) => Math.acos(Math.min(1, Vector3.Dot(way, ways[index]!))));
};

describe("a bow's limb", () => {
  it("is as made in its first bend", () => {
    for (const [index, at] of lineIn(0).entries()) expect(isThere(at, Vector3.Lerp(ROOT, TIP, index / (JOINTS - 1)))).toBe(true);
  });

  it("curves evenly from its root to its tip, no longer than before", () => {
    const line = lineIn(BENDS / 2);
    expect(isThere(line[0]!, ROOT)).toBe(true);
    expect(isThere(line.at(-1)!, limb.tipIn(BENDS / 2))).toBe(true);
    const long = line.slice(1).reduce((sum, at, index) => sum + Vector3.Distance(at, line[index]!), 0);
    expect(Math.abs(long - LONG)).toBeLessThan(LONG / 100);
    const turns = turnsIn(BENDS / 2);
    expect(Math.min(...turns)).toBeGreaterThan(0);
    expect(Math.max(...turns) - Math.min(...turns)).toBeLessThan(1e-3);
  });

  it("goes back with the string, in steps too small to be seen", () => {
    const tips = Array.from({ length: BENDS + 1 }, (_, bend) => limb.tipIn(bend));
    for (const [index, tip] of tips.entries()) {
      if (index === 0) continue;
      expect(tip.z).toBeLessThan(tips[index - 1]!.z);
      expect(Vector3.Distance(tip, tips[index - 1]!)).toBeLessThan(0.004);
    }
  });

  it("bends no further than the string asks for, and as far as it can for one too short", () => {
    const place = new Vector3(0, 0, -0.5);
    const near = Vector3.Distance(TIP, place) - 0.05;
    const bend = limb.bentTo(place, near);
    expect(Vector3.Distance(limb.tipIn(bend), place)).toBeLessThanOrEqual(near + 1e-3);
    expect(Vector3.Distance(limb.tipIn(bend - 1), place)).toBeGreaterThan(near);
    expect(limb.bentTo(place, 0)).toBe(BENDS);
  });
});
