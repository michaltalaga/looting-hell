import { describe, expect, it } from "vitest";
import { aboveOf, allowed, apartFrom, between, COMING_IN, eyesOver, lookingAt, movedBy, nearerBy, NEAREST, overGraves, raisedBy, turnedBy, watching } from "../../../../src/presentation/camp/road/campView";
import { layCemetery } from "../../../../src/presentation/camp/road/cemetery";
import type { CampView } from "../../../../src/presentation/camp/road/campView";

/** How far to the left the graves go, in metres. */
const GRAVES = 40;
const SPOT = { x: 6, z: 30, up: 3 };
/** Where the viewer's eyes are over the ground, were it level. */
const eyeOf = (view: CampView) => {
  const level = view.away * Math.cos(aboveOf(view));
  return { x: view.x - Math.sin(view.turn) * level, z: view.z - Math.cos(view.turn) * level };
};

describe("looking about the camp", () => {
  it("goes up to a spot notch by notch, the spot coming to the middle on the way, and no nearer than it may", () => {
    let view = COMING_IN;
    const left = Array.from({ length: 20 }, () => {
      view = nearerBy(view, 1, SPOT);
      return Math.hypot(view.x - SPOT.x, view.z - SPOT.z);
    });
    expect(left).toEqual([...left].sort((one, other) => other - one));
    expect(left.at(-1)).toBeLessThan(0.2);
    expect(view.away).toBe(NEAREST);
    expect(view.up).toBeCloseTo(SPOT.up, 1);
  });

  it("goes back to where the player came in from wherever they went, however they turned", () => {
    const gone = turnedBy(movedBy(nearerBy(COMING_IN, 8, SPOT), 5, 9), 0.7, 0.4);
    const [half, whole] = [nearerBy(gone, -4, null), nearerBy(gone, -30, null)];
    expect(half.turn).toBeGreaterThan(0);
    expect(half.turn).toBeLessThan(gone.turn);
    expect(apartFrom(whole, COMING_IN)).toBeCloseTo(0);
    // There is no further back.
    expect(apartFrom(nearerBy(whole, -5, null), COMING_IN)).toBeCloseTo(0);
  });

  it("looks down as far from near as from afar, past the band to the gate at first and straight at what it has gone up to", () => {
    const near = nearerBy(movedBy(COMING_IN, 4, 20), 30, SPOT);
    expect(near.tilt).toBe(COMING_IN.tilt);
    expect(aboveOf(near)).toBeCloseTo(near.tilt);
    expect(aboveOf(COMING_IN)).toBeGreaterThan(COMING_IN.tilt + 0.1);
  });

  it("nears what it looks at where it is given no spot", () => {
    const { away, ...rest } = nearerBy(COMING_IN, 2, null);
    expect(away).toBeLessThan(COMING_IN.away);
    expect(rest).toMatchObject({ x: COMING_IN.x, z: COMING_IN.z });
  });

  it("moves the way it looks, and comes down to the ground from something high", () => {
    const right = turnedBy({ ...COMING_IN, up: 8 }, Math.PI / 2, 0);
    const on = movedBy(right, 0, 6);
    expect([on.x, on.z]).toEqual([expect.closeTo(6), expect.closeTo(0)]);
    expect(on.up).toBe(COMING_IN.up);
  });

  it("goes straight up and down, by less from near, and changes nothing else of what is seen", () => {
    const near = nearerBy(COMING_IN, 30, SPOT);
    for (const view of [COMING_IN, near]) {
      const { raised, ...rest } = raisedBy(view, 1, 5);
      expect(raised).toBeGreaterThan(0);
      expect({ ...view, ...rest }).toEqual(view);
      expect(raisedBy(view, -1, 5).raised).toBeLessThan(0);
    }
    expect(raisedBy(near, 1, 5).raised).toBeLessThan((raisedBy(COMING_IN, 1, 5).raised ?? 0) / 3);
  });

  it("goes no further down than there is room, nor further up than the whole camp is seen from, and turns back at once from either", () => {
    const ROOM = 3;
    const low = raisedBy(COMING_IN, -50, ROOM);
    expect(low.raised).toBeCloseTo(-ROOM);
    expect(raisedBy(low, -1, 0)).toEqual(low);
    // The ground holds them up by 2 m: up is from there, and there is no further down.
    expect(raisedBy(COMING_IN, 1, -2).raised).toBeGreaterThan(2);
    expect(raisedBy(COMING_IN, -1, -2).raised).toBeCloseTo(0);
    const top = allowed(raisedBy(COMING_IN, 50, ROOM), GRAVES);
    expect(eyesOver(top).high).toBeLessThan(30);
    expect(allowed(raisedBy(top, 1, ROOM), GRAVES)).toEqual(top);
    // Whoever looks down from as high already, by the tilt alone, stays there.
    expect(allowed({ ...COMING_IN, tilt: 1.2 }, GRAVES).raised).toBe(0);
  });

  it("comes back from up there on the way to whatever it goes up to, and on the way back, but not all at once", () => {
    const up = raisedBy(COMING_IN, 5, 5);
    expect(nearerBy(up, 20, SPOT).raised).toBeCloseTo(0, 1);
    const [one, all] = [nearerBy(up, -1, null), nearerBy(up, -40, null)];
    expect(one.raised).toBeGreaterThan((up.raised ?? 0) / 2);
    expect(apartFrom(all, COMING_IN)).toBeCloseTo(0, 1);
    expect(movedBy(turnedBy(up, 0.3, 0.1), 4, 9).raised).toBe(up.raised);
    expect(lookingAt(up, SPOT)).toEqual(lookingAt(COMING_IN, SPOT));
    expect(between(COMING_IN, up, 0.5).raised).toBeCloseTo((up.raised ?? 0) / 2);
    expect(apartFrom(up, COMING_IN)).toBeCloseTo(up.raised ?? 0);
  });

  it("keeps to the valley, before what stands there and over the ground", () => {
    const far = allowed({ x: 900, z: 900, up: 90, away: 900, turn: 9, tilt: 9 }, GRAVES);
    expect(far.z).toBeLessThan(75);
    expect(far.x).toBeLessThan(20);
    expect(far.away).toBe(COMING_IN.away);
    expect(Math.abs(far.turn)).toBeLessThan(Math.PI / 2);
    expect(far.tilt).toBeLessThan(Math.PI / 2);
    const low = allowed({ ...COMING_IN, up: -5, away: 0, tilt: -1 }, GRAVES);
    expect([low.up > 0, low.away, low.tilt > 0]).toEqual([true, NEAREST, true]);
  });

  it("is open to the left as far as the graves go, but not up the road", () => {
    const leftAt = (z: number, graves: number) => allowed({ ...COMING_IN, x: -900, z }, graves).x;
    for (const { z } of layCemetery(20).graves) expect(leftAt(z, GRAVES)).toBe(-GRAVES);
    expect(leftAt(40, GRAVES)).toBe(leftAt(40, 0));
    expect(leftAt(40, 0)).toBeGreaterThan(-GRAVES / 2);
  });

  it("looks at a grave from higher than at somebody standing, and never from further off than before", () => {
    const [somebody, grave] = [lookingAt(COMING_IN, { x: 3, z: 1 }), lookingAt(COMING_IN, { x: -24, z: 1 })];
    expect(grave.tilt).toBeGreaterThan(somebody.tilt);
    expect(overGraves(GRAVES).x).toBe(-GRAVES);
    const near = nearerBy(COMING_IN, 12, { x: 0, z: 0, up: 1 });
    expect(lookingAt(near, { x: 3, z: 1 }).away).toBe(near.away);
  });

  it("looks up at somebody who has climbed something, and down again with them", () => {
    const [below, above] = [lookingAt(COMING_IN, SPOT), lookingAt(COMING_IN, SPOT, 4)];
    expect(above.up - below.up).toBe(4);
    expect(allowed(above, 0).up).toBe(above.up);
    expect(lookingAt(above, SPOT)).toEqual(below);
  });

  it("watches a building up the road from the road, so that none beside it is in the way", () => {
    const view = watching({ x: -9, z: 40, up: 2 }, 20);
    expect(Math.abs(eyeOf(view).x)).toBeLessThan(4);
    // What is beside the band is watched from right before it.
    expect(eyeOf(watching({ x: -9, z: 2, up: 2 }, 20)).x).toBeCloseTo(-9);
  });

  it("goes from one view to another by way of what lies between, gaze and all", () => {
    const aside = { ...COMING_IN, x: 10, gaze: { turn: 0.4, down: -0.2 } };
    expect(between(COMING_IN, aside, 0.5)).toMatchObject({ x: 5, gaze: { turn: 0.2, down: -0.1 } });
    expect(apartFrom(between(COMING_IN, aside, 1), aside)).toBeCloseTo(0);
  });
});
