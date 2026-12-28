import { describe, expect, it } from "vitest";
import { isInAfter, settingInAt, SETTINGS, wayInto } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import type { RelicWindow } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import { turnedBetween, turnToward } from "../../../../../../src/presentation/camp/road/ground";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";

const windowAt = (over: number): RelicWindow => ({ x: 8, z: 50, turn: -24, over, height: 10 + over, fits: { wide: 0.6, tall: 0.8, deep: 0.4 } });
type FirstClear = Parameters<typeof wayInto>[1];
/** Room from so far before the window on, in metres: for somebody whose hands may touch what is there, and for all they do. */
const roomFrom = (window: RelicWindow, near: number, far = near): FirstClear => (places, { but }) => places.find((place) => apart(place, window) >= (but ? near : far) - ROUNDING) ?? null;
const ROUNDING = 1e-6;
const NOWHERE_NEAR = 1000;
/** The way into a window that there is one into. */
function found(window: RelicWindow, firstClear: FirstClear) {
  const way = wayInto(window, firstClear);
  if (way === null || way === "not yet") throw new Error("There is no way in");
  return way;
}
const STEP = 0.05;
/** How somebody is as they set a relic into a window, from when they begin until they are done. */
function looksInto(window: RelicWindow) {
  const { setting } = found(window, roomFrom(window, 0));
  return Array.from({ length: Math.ceil(setting.takes / STEP) + 1 }, (_, look) => ({ seconds: look * STEP, ...settingInAt(setting, window, look * STEP) }));
}

describe("setting a relic into its window", () => {
  it("is done from straight before it: by hand from where the move is made for, or a little further out, and held up from as near as there is room", () => {
    const [window, high] = [windowAt(0.8), windowAt(2.8)];
    const byHand = found(window, roomFrom(window, 0)).stands;
    const [near, further] = [0, 1.6].map((from) => found(high, roomFrom(high, from)).stands);
    expect(apart(found(window, roomFrom(window, apart(byHand, window))).stands, window)).toBeCloseTo(apart(byHand, window));
    expect(apart(found(window, roomFrom(window, apart(byHand, window) + 0.03)).stands, window)).toBeLessThan(apart(byHand, window) + 0.06);
    expect(apart(near!, high)).toBeLessThan(apart(further!, high));
    for (const { x, z, turn } of [byHand, near!, further!]) {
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
    expect(apart(found(window, roomFrom(window, 1, 1.6)).stands, window)).toBeGreaterThan(1.59);
    expect(wayInto(window, roomFrom(window, 1, NOWHERE_NEAR))).toBeNull();
    // By hand it goes in however little room there is for it before the window.
    const low = windowAt(0.7);
    expect(found(low, roomFrom(low, 1, NOWHERE_NEAR)).setting.clip).not.toBe(found(window, roomFrom(window, 1)).setting.clip);
  });

  it.each([0.7, 1.1])("has it set down on the window's edge by hand, and only then pushed in, %f m over the ground", (over) => {
    const onItsWay = looksInto(windowAt(over)).flatMap(({ setIn }) => setIn ?? []);
    expect(onItsWay[0]).toMatchObject({ risen: 0, share: 0 });
    expect(onItsWay.at(-1)).toMatchObject({ risen: 1, share: 1, clears: 0 });
    expect(onItsWay.at(-1)!.juts).toBeLessThan(0.01);
    for (const [index, { share, risen, clears, juts }] of onItsWay.entries()) {
      const before = onItsWay[index - 1] ?? { share, risen, clears, juts };
      expect([share >= before.share, risen >= before.risen, clears <= before.clears, juts <= before.juts]).toEqual([true, true, true, true]);
      if (share < 1) expect(clears).toBe(onItsWay[0]!.clears);
      if (clears > 0) expect(juts).toBe(onItsWay[0]!.juts);
    }
  });

  it("has it come up first where no hand reaches, then go in clear of the window's edge, and be set down there at last", () => {
    const onItsWay = looksInto(windowAt(2.8)).flatMap(({ setIn }) => setIn ?? []);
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
  });

  it.each([0.7, 1.1, 2.8])("leaves nobody with it in their arms from the very moment it stands there, %f m over the ground", (over) => {
    const window = windowAt(over);
    const { setting } = found(window, roomFrom(window, 0));
    const looks = looksInto(window);
    for (const { seconds, setIn, pose } of looks) expect([setIn === undefined, pose.loaded === false]).toEqual([isInAfter(setting, seconds), isInAfter(setting, seconds)]);
    expect(looks.at(-1)!.pose.at).toBe(1);
  });
});
