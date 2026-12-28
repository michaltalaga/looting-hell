import { describe, expect, it } from "vitest";
import { inkOf } from "../../../../src/presentation/dom/map/drawn/ink";
import { timed } from "../../../../src/presentation/dom/map/drawn/penTimes";
import { penWay } from "../../../../src/presentation/dom/map/drawn/penWay";
import { Unfinished } from "../../../../src/presentation/dom/map/drawn/unfinished";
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
    const way = penWay(ink, WIDE, HIGH);
    const isRight = way.map(({ x }) => x > WIDE / 2);
    expect(isRight).toEqual(isRight.toSorted((a, b) => Number(a) - Number(b)));
    expect(new Set(isRight).size).toBe(2);
    expect(way.map(({ lifted }) => lifted)).toEqual(way.map((_, index) => index === 0 || index === isRight.indexOf(true)));
  });
});

describe("a pen on its way", () => {
  it("never goes back in time and takes a while over little, but not much longer over a lot", () => {
    const far = (spots: number) => timed(Array.from({ length: spots }, (_, index) => ({ x: index * 50, y: 0, lifted: false })));
    const [little, much] = [far(3), far(3000)].map((way) => way.at(-1)?.at ?? 0) as [number, number];
    expect(little).toBeGreaterThan(1);
    expect(much).toBeGreaterThan(little);
    expect(much).toBeLessThan(10);
    const times = far(20).map(({ at }) => at);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });

  it("has nothing to do where nothing is drawn", () => {
    expect(timed(penWay(new Float32Array(WIDE * HIGH), WIDE, HIGH))).toEqual([]);
  });
});

describe("a picture that isn't finished", () => {
  const unfinished = new Unfinished(finished, bare);
  const [paper] = [pointOf(bare, LEFT_THING)];
  const lies = (seconds: number, spot: { readonly x: number; readonly y: number }) => pointOf(unfinished.at(seconds), spot);
  /** The first moment at which something holds, looked for from the beginning on. */
  const when = (holds: (seconds: number) => boolean) => {
    for (let seconds = 0; seconds <= unfinished.takes + 1; seconds += 0.05) if (holds(seconds)) return seconds;
    return Number.POSITIVE_INFINITY;
  };

  it("begins as bare parchment over all that is to be drawn", () => {
    for (const thing of [LEFT_THING, EDGE_OF(LEFT_THING), RIGHT_THING, EDGE_OF(RIGHT_THING)]) expect(lies(-1, thing)).toEqual(paper);
  });

  it("covers nothing where nothing is to be drawn", () => {
    for (const seconds of [-1, 1, unfinished.takes]) expect(lies(seconds, NOTHING_THERE)[3]).toBe(0);
  });

  it("is the finished picture at its end, with the pen done before the colours", () => {
    const { pixels } = unfinished.at(unfinished.takes);
    expect(pixels.every((value, at) => at % 4 !== 3 || value === 0)).toBe(true);
    expect(unfinished.penTakes).toBeLessThan(unfinished.takes);
    expect(unfinished.penAt(unfinished.takes)).toBeNull();
  });

  it("gets its lines first, where the pen passes, and its colours only after them, from left to right", () => {
    const inked = [LEFT_THING, RIGHT_THING].map((thing) => when((seconds) => (lies(seconds, EDGE_OF(thing))[0] as number) < 100));
    const washed = [LEFT_THING, RIGHT_THING].map((thing) => when((seconds) => lies(seconds, thing)[3] === 0));
    expect(inked[0]).toBeLessThan(inked[1] as number);
    for (const [index, thing] of [LEFT_THING, RIGHT_THING].entries()) {
      expect(inked[index]).toBeLessThan(washed[index] as number);
      expect(washed[index], "and says when they are there").toBeLessThanOrEqual(unfinished.washedAt(thing) + 0.05);
    }
    expect(washed[0]).toBeLessThan(washed[1] as number);
  });

  it("has the pen on the lines all along", () => {
    for (let seconds = 0; seconds < unfinished.penTakes; seconds += 0.1) {
      const pen = unfinished.penAt(seconds);
      expect(pen).not.toBeNull();
      expect(pen!.x > 0 && pen!.x < WIDE && pen!.y > 0 && pen!.y < HIGH).toBe(true);
    }
  });
});
