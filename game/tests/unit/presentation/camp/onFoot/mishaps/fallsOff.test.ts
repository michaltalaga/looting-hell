import { describe, expect, it } from "vitest";
import type { Route } from "../../../../../../src/presentation/camp/onFoot/carrying";
import type { Deed, Two } from "../../../../../../src/presentation/camp/onFoot/carrying/deed";
import { fallsOff } from "../../../../../../src/presentation/camp/onFoot/mishaps/fallsOff";
import type { Distraction, Mishap } from "../../../../../../src/presentation/camp/onFoot/mishaps/mishap";
import { wayToGrave } from "../../../../../../src/presentation/camp/onFoot/routes";
import { BY_ROPES } from "../../../../../../src/presentation/camp/onFoot/settingDown/byRopes";
import { APART, aside, middleAt } from "../../../../../../src/presentation/camp/onFoot/stretcher";
import type { Obstacle } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { graveOf } from "../../../../../../src/presentation/camp/road/cemetery";
import type { GroundPoint } from "../../../../../../src/presentation/camp/road/ground";
import { BRIDGE, layRoad, STREAM } from "../../../../../../src/presentation/camp/road/roadPlan";
import { glidesOn } from "../../../../support/glides";

const LOOK = 0.05;
/** Farther than anybody gets from one look to the next, in metres. */
const JUMP = 0.12;
/** How far to their side of the stretcher's middle somebody comes to lie at most, in metres: right beside it, but not under it. */
const BESIDE = { least: 0.6, most: 1.1 };
/** How near the bearers' feet come to the middle of whoever lies on the ground at the nearest, in metres. */
const CLEAR = 0.35;

const { way } = wayToGrave(layRoad([]), graveOf(0), [], 0);
const route = (waitsAt: number | null = null): Route => ({ way, from: APART, waitsAt, aside: 0, setDown: BY_ROPES, takesUp: false });
/** Something to stare at so far to the left of the way, or to its right for less than 0, once they have come so far along it. */
const beside = (left: number, along = 87, from = 12): Distraction => ({ ...aside(way.at(along), left), from });
const TENT = beside(-8);
const mishapOf = (distractions: readonly Distraction[], { waitsAt = null, from = APART, inTheWay = [] }: { readonly waitsAt?: number | null; readonly from?: number; readonly inTheWay?: readonly Obstacle[] } = {}) => fallsOff(() => distractions).on(route(waitsAt), from, inTheWay);
const lostAt = ({ stops }: Mishap) => stops.at(-1)!.along;
/** How far to the left of the stretcher somebody lies who fell off it. */
function leftOf(mishap: Mishap): number {
  const middle = middleAt(way, lostAt(mishap));
  const [left, right] = [1, -1].map((by) => apart(aside(middle, by), mishap.lies)) as [number, number];
  return left < right ? apart(middle, mishap.lies) : -apart(middle, mishap.lies);
}
const post = ({ x, z }: GroundPoint): Obstacle => ({ from: { x, z }, to: { x, z }, clear: 0.6 });

describe("somebody who falls off a stretcher", () => {
  const usual = mishapOf([TENT])!;

  it("does so where both bearers stare at something, off the side away from it, and lies right beside the stretcher", () => {
    for (const side of [1, -1]) {
      const mishap = mishapOf([beside(side * 6)])!;
      const left = leftOf(mishap);
      expect(Math.sign(left)).toBe(-side);
      expect(Math.abs(left)).toBeGreaterThan(BESIDE.least);
      expect(Math.abs(left)).toBeLessThan(BESIDE.most);
      expect(Math.abs(lostAt(mishap) - 87)).toBeLessThan(3);
      const { laidOver } = mishap.asTheyWalk(0, lostAt(mishap));
      for (const bearer of ["front", "rear"] as const) {
        const [stare] = laidOver![bearer];
        expect(stare!.clip).toBe(`bear-${bearer}-stare-${side > 0 ? "left" : "right"}`);
        // Both have turned a good deal.
        expect(stare!.share).toBeGreaterThan(0.6);
      }
    }
  });

  it("doesn't where there is nothing to stare at, or only too far from their way", () => {
    expect(mishapOf([])).toBeNull();
    expect(mishapOf([beside(-8, 87, 7)])).toBeNull();
  });

  it("does so over the first of several things, or over the next where there is no room by that one", () => {
    const further = beside(9, 91);
    expect(leftOf(mishapOf([TENT, further])!)).toBeCloseTo(leftOf(usual));
    expect(lostAt(mishapOf([further, TENT])!)).toBeGreaterThan(lostAt(usual) + 2);
    const taken: Obstacle = { from: way.at(82), to: way.at(89.5), clear: 1.4 };
    expect(lostAt(mishapOf([TENT, further], { inTheWay: [taken] })!)).toBeGreaterThan(lostAt(usual) + 2);
  });

  it("never does so on the bridge", () => {
    const overTheBridge = Array.from({ length: 200 }, (_, index) => index).find((along) => way.at(along).z < STREAM.z)!;
    const mishap = mishapOf([beside(-5, overTheBridge)]);
    expect(mishap?.lies.z ?? -Infinity).toBeLessThan(STREAM.z - BRIDGE.long / 2);
  });

  it("is missed only a way further on, whereupon they come back to where it happened", () => {
    const [notices, comesBack] = usual.stops;
    expect(notices!.along).toBeGreaterThan(lostAt(usual) + 2 * APART);
    expect(comesBack!.along).toBe(lostAt(usual));
    expect(usual.stops).toHaveLength(2);
  });

  it("does so a little sooner or later where something stands in that place already, or the bearers are to wait there", () => {
    const inTheWay = mishapOf([TENT], { inTheWay: [post(usual.lies)] })!;
    expect(lostAt(inTheWay)).not.toBe(lostAt(usual));
    expect(apart(inTheWay.lies, usual.lies)).toBeGreaterThan(0.6);
    // Whoever waits before that sees nothing of it until they are let through.
    expect(mishapOf([TENT], { waitsAt: usual.begins - 2 })).not.toBeNull();
    expect(mishapOf([TENT], { waitsAt: lostAt(usual) + 1 })).toBeNull();
  });

  it("doesn't where there is no room for it any more: past the place, or with something in the way everywhere", () => {
    expect(mishapOf([TENT], { from: lostAt(usual) + 1 })).toBeNull();
    const everywhere: Obstacle = { from: way.at(APART), to: way.at(way.long), clear: 60 };
    expect(mishapOf([TENT], { inTheWay: [everywhere] })).toBeNull();
  });

  it("falls without a jump, and is gone from the stretcher until they have come back", () => {
    const along = Array.from({ length: 300 }, (_, index) => usual.begins + index * 0.05).filter((at) => at < usual.stops[0]!.along);
    const loose = along.map((at) => usual.asTheyWalk(0, at).tips?.rider.loose ?? 0);
    expect([loose[0], loose.at(-1), loose]).toEqual([0, 1, loose.toSorted((one, other) => one - other)]);
    expect(Math.max(...loose.slice(1).map((share, index) => share - loose[index]!))).toBeLessThan(0.2);
    expect(usual.asTheyWalk(0, usual.begins - 1)).toEqual({});
    expect(usual.asTheyWalk(1, lostAt(usual) + 2)).toMatchObject({ isLost: true });
    expect(usual.asTheyWalk(2, lostAt(usual) + 1)).toEqual({});
  });
});

describe.each([1, -1])("two who lift somebody back onto their stretcher, who fell off to its side %d", (side) => {
  const mishap = mishapOf([beside(-side * 7)])!;
  const at = lostAt(mishap);
  const places = { front: way.at(at), rear: way.at(way.behind(at, APART)) };
  const two: Two = { places, goes: { front: glidesOn, rear: glidesOn } };
  const deed: Deed = mishap.stops.at(-1)!.doneBy(two);
  const looks = Array.from({ length: Math.ceil(deed.lasts / LOOK) + 1 }, (_, index) => deed.at(Math.min(deed.lasts, index * LOOK)));

  it("put it down, take them up in their arms from where they lie, lay them on it, and hold it again as they did", () => {
    const [first, last] = [looks[0]!, looks.at(-1)!];
    expect([first.held, first.isLost, first.tips!.rider.borne]).toEqual([1, true, 0]);
    expect(last).toMatchObject({ held: 1, isLost: false, tips: { leans: 0, rider: { loose: 0, slid: 0, borne: 0 } } });
    // Nobody is lifted while the stretcher is still in their hands, and nobody gets onto it but out of their arms.
    expect(looks.filter(({ held, tips }) => held > 0 && tips!.rider.borne! > 0)).toEqual([]);
    const lifted = looks.map(({ tips }) => tips!.rider.borne!);
    expect(Math.max(...lifted)).toBe(1);
    expect(looks.slice(1).filter(({ tips }, index) => tips!.rider.loose !== looks[index]!.tips!.rider.loose && lifted[index]! < 1)).toEqual([]);
  });

  it("stand beside whoever lies there where a place was kept for it, and get there and back without a jump or a step on them", () => {
    const takingUp = looks.find(({ stances, tips }) => stances.front.pose.clip === "carry-lift" && tips!.rider.borne === 0)!;
    expect(apart(takingUp.stances.front, mishap.beside.to)).toBeLessThan(0.1);
    expect(apart(takingUp.stances.rear, mishap.beside.from)).toBeLessThan(0.1);
    for (const bearer of ["front", "rear"] as const) {
      const steps = looks.map(({ stances }) => stances[bearer]);
      expect(apart(steps[0]!, places[bearer])).toBeLessThan(0.01);
      expect(apart(steps.at(-1)!, places[bearer])).toBeLessThan(0.05);
      expect(Math.max(...steps.slice(1).map((step, index) => apart(step, steps[index]!)))).toBeLessThan(JUMP);
      const lying = looks.filter(({ tips }) => tips!.rider.borne === 0 && tips!.rider.loose === 1);
      expect(Math.min(...lying.map(({ stances }) => apart(stances[bearer], mishap.lies)))).toBeGreaterThan(CLEAR);
    }
  });
});
