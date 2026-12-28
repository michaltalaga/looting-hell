import { describe, expect, it } from "vitest";
import { isInAfter, placesBefore, settingFrom, settingInAt, SETTINGS } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import type { RelicWindow } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";

const windowAt = (over: number): RelicWindow => ({ x: 8, z: 50, turn: -24, over, height: 10 + over, fits: { wide: 0.6, tall: 0.8, deep: 0.4 } });
const NEAR = placesBefore(windowAt(0.8))[0]!;
const STEP = 0.05;

describe("setting a relic into its window", () => {
  it("is done from straight before it, as near as there is room", () => {
    const window = windowAt(0.8);
    const places = placesBefore(window);
    const far = places.map((place) => apart(place, window));
    expect(far).toEqual(far.toSorted((one, other) => one - other));
    for (const place of places) expect(Math.abs(place.turn - window.turn) % 360).toBeCloseTo(180);
  });

  it("is done by hand where the window can be reached, each height in its own way, and by holding it up where it can't", () => {
    const [low, high, higher] = [0.7, 1.1, 2.8].map((over) => settingFrom(NEAR, windowAt(over)).clip);
    expect(new Set([low, high, higher]).size).toBe(3);
    const fromAfar = settingFrom(placesBefore(windowAt(0.7)).at(-1)!, windowAt(0.7)).clip;
    expect(fromAfar).toBe(higher);
    for (const clip of [low, high, higher]) expect(SETTINGS).toContain(clip);
  });

  it.each([0.7, 1.1, 2.8])("has it come up first, then go in clear of the window's edge, and be set down there at last, %f m over the ground", (over) => {
    const window = windowAt(over);
    const setting = settingFrom(NEAR, window);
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
