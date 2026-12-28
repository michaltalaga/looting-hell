import { describe, expect, it } from "vitest";
import { isInAfter, settingInAt, SETTINGS, wayInto } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import type { RelicWindow } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import { turnedBetween, turnToward } from "../../../../../../src/presentation/camp/road/ground";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";

const windowAt = (over: number): RelicWindow => ({ x: 8, z: 50, turn: -24, over, height: 10 + over, fits: { wide: 0.6, tall: 0.8, deep: 0.4 } });
type FirstClear = Parameters<typeof wayInto>[1];
/** Room from so far before the window on, in metres: for somebody whose hands may touch what is there, and for all they do. */
const roomFrom = (window: RelicWindow, near: number, far = near): FirstClear => (places, { but }) => places.find((place) => apart(place, window) >= (but ? near : far)) ?? null;
const NOWHERE_NEAR = 1000;
/** The way into a window that there is one into. */
function found(window: RelicWindow, firstClear: FirstClear) {
  const way = wayInto(window, firstClear);
  if (way === null || way === "not yet") throw new Error("There is no way in");
  return way;
}
const STEP = 0.05;

describe("setting a relic into its window", () => {
  it("is done from straight before it, as near as there is room", () => {
    const window = windowAt(0.8);
    const [near, further] = [0, 1.2].map((from) => found(window, roomFrom(window, from)).stands);
    expect(apart(near!, window)).toBeLessThan(apart(further!, window));
    expect(apart(further!, window)).toBeLessThan(1.3);
    for (const { x, z, turn } of [near!, further!]) {
      expect(Math.abs(turn - window.turn) % 360).toBeCloseTo(180);
      expect(turnedBetween(turn, turnToward({ x, z }, window))).toBeCloseTo(0);
    }
    expect(wayInto(window, () => null)).toBeNull();
    expect(wayInto(window, () => "not yet")).toBe("not yet");
  });

  it("is done by hand where the window can be reached, each height in its own way, and by holding it up where it can't", () => {
    const clipAt = (over: number, from = 0) => found(windowAt(over), roomFrom(windowAt(over), from)).setting.clip;
    const [low, high, higher] = [0.7, 1.1, 2.8].map((over) => clipAt(over));
    expect(new Set([low, high, higher]).size).toBe(3);
    expect(clipAt(0.7, 2)).toBe(higher);
    for (const clip of [low, high, higher]) expect(SETTINGS).toContain(clip);
  });

  it("is held up from where the relic is clear of what stands there too, not the hands' reach away", () => {
    const window = windowAt(2.8);
    expect(apart(found(window, roomFrom(window, 1, 1.6)).stands, window)).toBeGreaterThanOrEqual(1.6);
    expect(wayInto(window, roomFrom(window, 1, NOWHERE_NEAR))).toBeNull();
    // By hand it goes in however little room there is for it before the window.
    const low = windowAt(0.7);
    expect(apart(found(low, roomFrom(low, 1, NOWHERE_NEAR)).stands, low)).toBeLessThan(1.3);
  });

  it.each([0.7, 1.1, 2.8])("has it come up first, then go in clear of the window's edge, and be set down there at last, %f m over the ground", (over) => {
    const window = windowAt(over);
    const { setting } = found(window, roomFrom(window, 0));
    const looks = Array.from({ length: Math.ceil(setting.takes / STEP) + 1 }, (_, look) => ({ seconds: look * STEP, ...settingInAt(setting, window, look * STEP) }));
    const onItsWay = looks.flatMap(({ setIn }) => setIn ?? []);
    expect(onItsWay[0]).toMatchObject({ risen: 0, share: 0 });
    expect(onItsWay.at(-1)!.share).toBe(1);
    expect(onItsWay.at(-1)!.clears).toBeLessThan(onItsWay[0]!.clears);
    for (const [index, now] of onItsWay.entries()) {
      const before = onItsWay[index - 1] ?? now;
      expect(now.risen).toBeGreaterThanOrEqual(before.risen);
      expect(now.share).toBeGreaterThanOrEqual(before.share);
      if (now.share > 0.1) expect(now.risen).toBeGreaterThan(0.95);
      if (now.share < 1) expect(now.clears).toBe(onItsWay[0]!.clears);
    }
    // Nobody has it in their arms from the very moment it stands there.
    for (const { seconds, setIn, pose } of looks) expect([setIn === undefined, pose.loaded === false]).toEqual([isInAfter(setting, seconds), isInAfter(setting, seconds)]);
    expect(looks.at(-1)!.pose.at).toBe(1);
  });
});
