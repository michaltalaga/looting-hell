import { beforeEach, describe, expect, it, vi } from "vitest";
import { Turns } from "../../../../../src/presentation/camp/pictures/turns";
import { settle } from "../campFixtures";

/** Has a moment of leisure come. */
let rest: (() => void)[];
let turns: Turns;
let done: string[];

const leisure = vi.fn((_tookMs: number) => new Promise<void>((resolve) => rest.push(resolve)));
const does = (name: string) => () => {
  done.push(name);
  return Promise.resolve(name);
};
const pressing = () => false;
const canWait = () => true;

beforeEach(() => {
  leisure.mockClear();
  rest = [];
  done = [];
  turns = new Turns(leisure);
});

describe("work that takes turns", () => {
  it("is done one bit at a time, in the order it was asked for", async () => {
    let finish: () => void = () => undefined;
    const first = turns.take(() => new Promise<void>((resolve) => (finish = resolve)), pressing);
    const others = [turns.take(does("second"), pressing), turns.take(does("third"), pressing)];
    await settle();
    expect(done).toEqual([]);
    finish();
    await first;
    expect(await Promise.all(others)).toEqual(["second", "third"]);
    expect(done).toEqual(["second", "third"]);
    expect(leisure).not.toHaveBeenCalled();
  });

  it("waits for leisure where it can wait, before each bit, and lets what can't go first", async () => {
    void turns.take(does("ahead"), canWait);
    void turns.take(does("further ahead"), canWait);
    await settle();
    expect(done).toEqual([]);
    await turns.take(does("looked for"), pressing);
    expect(done).toEqual(["looked for"]);
    await settle();
    rest.at(-1)?.();
    await settle();
    expect(done).toEqual(["looked for", "ahead"]);
  });

  it("is done at once when it can't wait any longer", async () => {
    let isLookedFor = false;
    void turns.take(does("ahead"), canWait);
    void turns.take(does("hurried"), () => !isLookedFor);
    await settle();
    isLookedFor = true;
    turns.lookAgain();
    await settle();
    expect(done).toEqual(["hurried"]);
  });

  it("goes on after a bit that fails", async () => {
    const failed = turns.take(() => Promise.reject(new Error("no")), pressing);
    const next = turns.take(does("next"), pressing);
    await expect(failed).rejects.toThrow(Error);
    expect(await next).toBe("next");
  });

  it("says how long the last bit took, so that the rest after it can be as long", async () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    void turns.take(() => {
      now += 400;
      return Promise.resolve();
    }, pressing);
    void turns.take(does("ahead"), canWait);
    await settle();
    expect(leisure.mock.calls).toEqual([[400]]);
    vi.restoreAllMocks();
  });
});
