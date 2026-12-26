// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Heart } from "../../../../src/presentation/afterBattle/heart";
import { RECIPES } from "../../../../tools/sounds/recipes";

const LONG = 30_000;
/** The pause before a beat is at least so many times that between its two blows, or they aren't heard as a pair. */
const PLAINLY_LONGER = 1.8;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** The moments at which a heart beats that is left to race, in seconds. */
function raced(): number[] {
  const beats: number[] = [];
  const heart = new Heart(() => beats.push(Date.now() / 1000));
  heart.start();
  vi.advanceTimersByTime(LONG);
  heart.stop();
  return beats;
}

describe("a racing heart", () => {
  it("is heard to beat in twos even at its fastest, never as one even row of ticks", () => {
    expect(RECIPES["heartbeat"]).toHaveLength(1);
    const beats = raced();
    const fastest = Math.min(...beats.slice(1).map((beat, index) => beat - (beats[index] ?? 0)));
    for (const { cuts } of RECIPES["heartbeat"] ?? []) {
      const [first, second, ...more] = cuts.map(({ at = 0 }) => at);
      expect(more).toEqual([]);
      const between = (second ?? 0) - (first ?? 0);
      expect(between).toBeGreaterThan(0);
      expect(fastest - between).toBeGreaterThan(between * PLAINLY_LONGER);
    }
  });
});
