import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermitSign } from "../../../../../src/presentation/battle/permit/permitSign";

/** Longer than the sign is up once stamped, in milliseconds. */
const LONG = 5000;

let sign: PermitSign;
const changed = vi.fn();
const is = (state: "up" | "stamped") => sign.piece.name?.split(" ").includes(state);

beforeEach(() => {
  vi.useFakeTimers();
  sign = new PermitSign(changed);
});

afterEach(() => {
  sign.dispose();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("the band's permit over a battle", () => {
  it("stays for as long as it is read, is stamped as it is accepted, and then goes by itself", () => {
    expect(is("up")).toBe(false);
    sign.hand();
    vi.advanceTimersByTime(10 * LONG);
    expect([is("up"), is("stamped")]).toEqual([true, false]);
    sign.accept();
    expect([is("up"), is("stamped")]).toEqual([true, true]);
    vi.advanceTimersByTime(LONG);
    expect([is("up"), is("stamped")]).toEqual([false, false]);
    expect(changed).toHaveBeenCalledTimes(3);
  });

  it("can be taken down while it is read and once it is stamped, and leaves nothing behind", () => {
    sign.hand();
    sign.takeDown();
    expect(is("up")).toBe(false);
    sign.hand();
    sign.accept();
    sign.takeDown();
    expect(is("up")).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    changed.mockClear();
    sign.takeDown();
    expect(changed).not.toHaveBeenCalled();
  });
});
