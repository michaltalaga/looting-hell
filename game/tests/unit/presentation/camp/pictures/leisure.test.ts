// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { leisure } from "../../../../../src/presentation/camp/pictures/leisure";

/** How long a rest after work of this many ms lasts. */
async function restAfter(tookMs: number): Promise<number> {
  const began = Date.now();
  const rested = leisure(tookMs).then(() => Date.now() - began);
  await vi.runAllTimersAsync();
  return rested;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("leisure in a browser", () => {
  it("comes after a rest, twice as long as the work before it was, however slow the machine", async () => {
    expect(await restAfter(0)).toBeGreaterThan(0);
    expect(await restAfter(3000)).toBeGreaterThanOrEqual(6000);
  });

  it("comes only once the page has nothing to do, where the browser can say so", async () => {
    let isIdle: () => void = () => undefined;
    vi.stubGlobal("requestIdleCallback", (then: () => void) => (isIdle = then));
    const rested = vi.fn();
    void leisure(0).then(rested);
    await vi.runAllTimersAsync();
    expect(rested).not.toHaveBeenCalled();
    isIdle();
    await vi.runAllTimersAsync();
    expect(rested).toHaveBeenCalledOnce();
  });
});
