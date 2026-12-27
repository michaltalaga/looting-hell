// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FightSign } from "../../../../../src/presentation/battle/opening/fightSign";

/** Longer than the sign is up, in milliseconds. */
const LONG = 5000;

let sign: FightSign;
const announce = vi.fn();
const isUp = () => sign.element.classList.contains("up");

beforeEach(() => {
  vi.useFakeTimers();
  sign = new FightSign(announce);
  document.body.append(sign.element);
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
      expect(announce).toHaveBeenCalledTimes(time);
      vi.advanceTimersByTime(LONG);
      expect(isUp()).toBe(false);
    }
    expect(announce).toHaveBeenLastCalledWith({ type: "fightBegins" });
  });

  it("can be taken down at once, and leaves nothing behind", () => {
    sign.show();
    sign.takeDown();
    expect(isUp()).toBe(false);
    sign.show();
    sign.dispose();
    expect(sign.element.isConnected).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
