import { describe, expect, it } from "vitest";
import { isInAfter, settingFor, settingInAt, wayInto } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import type { RelicWindow } from "../../../../../../src/presentation/camp/onFoot/home/relicWindow";
import { isLifted, WAYS_IN } from "../../../../../../src/presentation/camp/onFoot/home/settingIn";
import type { Standing } from "../../../../../../src/presentation/camp/road/ground";
import { turnedBetween } from "../../../../../../src/presentation/camp/road/ground";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";

const PEEL: Standing = { x: 11, z: 49, turn: 156 };
const windowAt = (over: number, peel: Standing | null = PEEL): RelicWindow => ({ x: 8, z: 50, turn: -24, over, height: 10 + over, fits: { wide: 0.6, tall: 0.8, deep: 0.4 }, peel });
const BY_HAND = [0.7, 1.1];
const LIFTED = [2.12, 2.83, 3.52];
type FirstClear = Parameters<typeof wayInto>[1];
/** Room from so far before the window on, in metres. */
const roomFrom = (window: RelicWindow, near = 0): FirstClear => (places) => places.find((place) => apart(place, window) >= near) ?? null;
const ROUNDING = 1e-6;
/** The way into a window that there is one into. */
function found(window: RelicWindow, firstClear = roomFrom(window)) {
  const way = wayInto(window, firstClear);
  if (way === null || way === "not yet") throw new Error("There is no way in");
  return way;
}
const STEP = 0.05;
/** How somebody is as they set a relic into a window, from when they begin until they are done. */
function looksInto(window: RelicWindow) {
  const { setting } = found(window);
  return Array.from({ length: Math.ceil(setting.takes / STEP) + 1 }, (_, look) => ({ seconds: look * STEP, ...settingInAt(setting, window, look * STEP) }));
}

describe("setting a relic into its window", () => {
  it.each([...BY_HAND, ...LIFTED])("is done from where its move is made for, or a very little further out, facing the window, %f m over the ground", (over) => {
    const window = windowAt(over);
    const { stands } = found(window);
    const [there, further] = [apart(stands, window), apart(found(window, roomFrom(window, apart(stands, window) + 0.01)).stands, window)];
    expect(Math.abs(turnedBetween(stands.turn, window.turn))).toBeCloseTo(180);
    expect(further).toBeGreaterThan(there);
    expect(further).toBeLessThan(there + 0.06);
    expect(wayInto(window, roomFrom(window, there + 0.5))).toBeNull();
    expect(wayInto(window, () => "not yet")).toBe("not yet");
  });

  it("is done by hand where the window can be reached, and on the long shovel where it can't, each height in its own way", () => {
    const settings = [...BY_HAND, ...LIFTED].map((over) => found(windowAt(over)).setting);
    expect(new Set(settings).size).toBe(WAYS_IN.length);
    expect(settings.map(isLifted)).toEqual([...BY_HAND.map(() => false), ...LIFTED.map(() => true)]);
    // Whoever has the shovel on their right stands to the left of the window, for its end to come before the middle of that.
    for (const { aside } of settings.filter(isLifted)) expect(aside).toBeGreaterThan(0);
  });

  it("can't be done where no hand reaches and there is no such shovel, nor higher than one gets with it", () => {
    for (const over of LIFTED) expect(settingFor(windowAt(over, null))).toBeNull();
    for (const over of BY_HAND) expect(settingFor(windowAt(over, null))).toBe(settingFor(windowAt(over)));
    expect(settingFor(windowAt(4))).toBeNull();
  });

  it.each(BY_HAND)("has it set down on the window's edge by hand, and only then pushed in, %f m over the ground", (over) => {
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

  it.each(LIFTED)("has it lie on the shovel's board all the way in, %f m over the ground, until the board is drawn out from under it", (over) => {
    const window = windowAt(over);
    const looks = looksInto(window);
    const [first, last] = [looks[0]!, looks.at(-1)!];
    expect([first.setIn!.share, first.reaches!.share, last.reaches!.share]).toEqual([0, 0, 0]);
    // The board has its middle so far ahead of its pin, so this is how far the pin is from under the relic.
    const ahead = found(window).setting.board!(0).juts - first.setIn!.juts;
    expect(ahead).toBeCloseTo(0);
    const drawnFrom = looks.findIndex(({ setIn, seconds }) => setIn && setIn.juts === 0 && found(window).setting.board!(seconds).juts > 0);
    expect(drawnFrom).toBeGreaterThan(0);
    for (const { setIn, reaches, seconds } of looks.slice(0, drawnFrom)) {
      const board = found(window).setting.board!(seconds);
      expect([setIn!.share, setIn!.juts, setIn!.clears]).toEqual([reaches!.share, board.juts, board.clears]);
      expect(reaches!.height).toBeCloseTo(window.height + setIn!.clears);
    }
    // It never sinks through the board onto the floor before that is on its way out.
    for (const { setIn, seconds } of looks.slice(drawnFrom)) if (setIn) expect(setIn.clears).toBeLessThanOrEqual(found(window).setting.board!(seconds).clears + ROUNDING);
    expect(looks.findLast(({ setIn }) => setIn)!.setIn!.clears).toBeLessThan(0.01);
  });

  it.each([...BY_HAND, ...LIFTED])("leaves nobody with it from the very moment it stands there, %f m over the ground", (over) => {
    const window = windowAt(over);
    const { setting } = found(window);
    const looks = looksInto(window);
    for (const { seconds, setIn, pose } of looks) expect([setIn === undefined, pose.loaded === false]).toEqual([isInAfter(setting, seconds), isInAfter(setting, seconds)]);
    expect(looks.at(-1)!.pose.at).toBe(1);
  });
});
