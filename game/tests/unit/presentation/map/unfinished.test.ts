import { describe, expect, it } from "vitest";
import { inkOf } from "../../../../src/presentation/dom/map/drawn/ink";
import { BRUSH, PEN } from "../../../../src/presentation/dom/map/drawn/hands";
import { Unfinished } from "../../../../src/presentation/dom/map/drawn/unfinished";
import { wayOver } from "../../../../src/presentation/dom/map/drawn/wayOver";
import { timed } from "../../../../src/presentation/dom/map/drawn/wayTimes";
import { bare, EDGE_OF, finished, HIGH, LEFT_THING, NOTHING_THERE, pointOf, RIGHT_THING, WIDE } from "./inkedPictures";

const inkAt = (ink: Float32Array, { x, y }: { readonly x: number; readonly y: number }) => ink[y * WIDE + x] as number;

describe("the lines of a painted picture", () => {
  const ink = inkOf(finished);

  it("are the outlines of what is painted, not all of it, and nothing on bare parchment", () => {
    expect(inkAt(ink, EDGE_OF(LEFT_THING))).toBe(1);
    expect(inkAt(ink, LEFT_THING)).toBeLessThan(inkAt(ink, EDGE_OF(LEFT_THING)));
    expect(inkAt(ink, NOTHING_THERE)).toBe(0);
  });

  it("are drawn along, one thing after another from left to right, with the pen lifted only between them", () => {
    const way = wayOver(ink, WIDE, HIGH, PEN);
    const isRight = way.map(({ x }) => x > WIDE / 2);
    expect(isRight).toEqual(isRight.toSorted((a, b) => Number(a) - Number(b)));
    expect(new Set(isRight).size).toBe(2);
    expect(way.map(({ lifted }) => lifted)).toEqual(way.map((_, index) => index === 0 || index === isRight.indexOf(true)));
  });
});

describe.each([["a pen", PEN], ["a brush", BRUSH]])("%s on its way", (_, hand) => {
  it("never goes back in time and takes a while over little, but not much longer over a lot", () => {
    const far = (spots: number) => timed(Array.from({ length: spots }, (_, index) => ({ x: index * 50, y: 0, lifted: false })), hand);
    const [little, much] = [far(3), far(3000)].map((way) => way.at(-1)?.at ?? 0) as [number, number];
    expect(little).toBeGreaterThan(1);
    expect(much).toBeGreaterThan(little);
    expect(much).toBeLessThan(10);
    const times = far(20).map(({ at }) => at);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });

  it("has nothing to do where nothing is drawn", () => {
    expect(timed(wayOver(new Float32Array(WIDE * HIGH), WIDE, HIGH, hand), hand)).toEqual([]);
  });
});

describe("a picture that isn't finished", () => {
  const unfinished = new Unfinished(finished, bare);
  const { pen, brush } = unfinished;
  /** Long before a tool begins. */
  const NOT_YET = -10;
  type Spot = { readonly x: number; readonly y: number };
  const lies = (spot: Spot, drawnFor: number, paintedFor: number) => pointOf(unfinished.at(drawnFor, paintedFor), spot);
  const drawn = (spot: Spot, seconds: number) => lies(spot, seconds, NOT_YET);
  const painted = (spot: Spot, seconds: number) => lies(spot, pen.takes, seconds);
  /** The first moment at which something holds, looked for from the beginning on. */
  const when = (holds: (seconds: number) => boolean) => {
    for (let seconds = 0; seconds <= unfinished.isDryAt + 1; seconds += 0.05) if (holds(seconds)) return seconds;
    return Number.POSITIVE_INFINITY;
  };
  const isDark = ([red]: readonly number[]) => (red as number) < 100;

  it("begins as bare parchment over all that is to be drawn", () => {
    for (const thing of [LEFT_THING, EDGE_OF(LEFT_THING), RIGHT_THING, EDGE_OF(RIGHT_THING)]) expect(drawn(thing, NOT_YET)).toEqual(pointOf(bare, thing));
  });

  it("covers nothing where nothing is to be drawn", () => {
    for (const [pens, brushes] of [[NOT_YET, NOT_YET], [1, NOT_YET], [pen.takes, 1]] as const) expect(lies(NOTHING_THERE, pens, brushes)[3]).toBe(0);
  });

  it("has all of its lines before any of its colours", () => {
    for (const thing of [LEFT_THING, RIGHT_THING]) {
      expect(isDark(drawn(EDGE_OF(thing), pen.takes + 0.1))).toBe(true);
      expect(drawn(thing, pen.takes + 0.1), "a sketch, on parchment that is bare still").toEqual(pointOf(bare, thing));
    }
  });

  it("gets its lines where the pen passes and its colours where the brush does, each from left to right", () => {
    const [inkedLeft, inkedRight] = [LEFT_THING, RIGHT_THING].map((thing) => when((seconds) => isDark(drawn(EDGE_OF(thing), seconds)))) as [number, number];
    const [laidLeft, laidRight] = [LEFT_THING, RIGHT_THING].map((thing) => when((seconds) => isDark(painted(thing, seconds)))) as [number, number];
    expect(inkedLeft).toBeLessThan(inkedRight);
    expect(laidLeft).toBeLessThan(laidRight);
    expect(laidRight).toBeLessThanOrEqual(brush.takes + 0.2);
  });

  it("is the finished picture once the paint is dry, and says when that is", () => {
    for (const thing of [LEFT_THING, RIGHT_THING]) {
      const isDry = when((seconds) => painted(thing, seconds)[3] === 0);
      expect(isDry).toBeGreaterThan(when((seconds) => isDark(painted(thing, seconds))));
      expect(isDry).toBeLessThanOrEqual(unfinished.dryAt(thing) + 0.05);
      expect(unfinished.dryAt(thing)).toBeLessThanOrEqual(unfinished.isDryAt);
    }
    const { pixels } = unfinished.at(pen.takes, unfinished.isDryAt);
    expect(pixels.every((value, at) => at % 4 !== 3 || value === 0)).toBe(true);
  });

  it("has each tool on the picture for as long as it works, and nowhere after", () => {
    for (const tool of [pen, brush]) {
      for (let seconds = 0; seconds < tool.takes; seconds += 0.1) {
        const spot = tool.spotAt(seconds);
        expect(spot).not.toBeNull();
        expect(spot!.x > 0 && spot!.x < WIDE && spot!.y > 0 && spot!.y < HIGH).toBe(true);
      }
      expect(tool.spotAt(tool.takes + 0.1)).toBeNull();
    }
  });
});
