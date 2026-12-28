import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FightSign } from "../../../../../src/presentation/battle/opening/fightSign";

/** Longer than the sign is up, in milliseconds. */
const LONG = 5000;

let sign: FightSign;
const announce = vi.fn();
const changed = vi.fn();
const isUp = () => sign.piece.name?.split(" ").includes("up");

beforeEach(() => {
  vi.useFakeTimers();
  sign = new FightSign(changed, announce);
});

afterEach(() => {
  sign.dispose();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("the sign that a fight begins", () => {
  it("comes up each time two sides meet, says so, and is gone again by itself", () => {
    expect(isUp()).toBe(false);
    for (const time of [1, 2]) {
      sign.show();
      expect(isUp()).toBe(true);
      expect(changed).toHaveBeenCalledTimes(2 * time - 1);
      expect(announce).toHaveBeenCalledTimes(time);
      vi.advanceTimersByTime(LONG);
      expect(isUp()).toBe(false);
      expect(changed).toHaveBeenCalledTimes(2 * time);
    }
    expect(announce).toHaveBeenLastCalledWith({ type: "fightBegins" });
  });

  it("comes up anew while it is still up from the time before", () => {
    sign.show();
    const before = sign.piece.key;
    vi.advanceTimersByTime(1000);
    sign.show();
    expect(sign.piece.key).not.toBe(before);
    vi.advanceTimersByTime(1000);
    expect(isUp()).toBe(true);
  });

  it("can be taken down at once, and leaves nothing behind", () => {
    sign.show();
    sign.takeDown();
    expect(isUp()).toBe(false);
    sign.show();
    sign.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});
