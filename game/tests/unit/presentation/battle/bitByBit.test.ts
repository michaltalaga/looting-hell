import { beforeEach, describe, expect, it } from "vitest";
import type { Pace, Steps } from "../../../../src/presentation/figures/bitByBit";
import { BitByBit } from "../../../../src/presentation/figures/bitByBit";

/** What a step of the work takes, in ms. */
const STEP_MS = 2;
const PACE: Pace = { leastMs: 4, share: 0.5 };

let now: number;
let done: string[];
let work: BitByBit;

/** So many steps, each noted as it is done, that come to the work's name. */
function* stepsOf(name: string, count: number): Steps<string> {
  for (let step = 1; step <= count; step += 1) {
    now += STEP_MS;
    done.push(`${name}${step}`);
    yield;
  }
  return name;
}

/** Goes wrong after a step. */
function* breaking(): Steps<string> {
  yield;
  throw new RangeError("broken");
}

beforeEach(() => {
  now = 0;
  done = [];
  work = new BitByBit(() => now);
});

describe("work done bit by bit", () => {
  it("does a little at each go and hands over what it comes to only at the end", async () => {
    let result: string | null = null;
    const whole = work.add("a", stepsOf("a", 3)).then((name) => (result = name));
    work.goOn(PACE);
    expect(done).toEqual(["a1", "a2"]);
    await Promise.resolve();
    expect(result).toBeNull();
    work.goOn(PACE);
    expect(await whole).toBe("a");
    expect(done).toEqual(["a1", "a2", "a3"]);
  });

  it("takes a share of the time gone by where frames are slow, but no more for a page that was left for long", () => {
    void work.add("a", stepsOf("a", 10_000));
    now += 40;
    work.goOn(PACE);
    expect(done).toHaveLength(10);
    now += 3_600_000;
    work.goOn(PACE);
    expect(done.length).toBeLessThan(200);
  });

  it("does what somebody waits for first, then the rest as it was asked for", async () => {
    const all = Promise.all([work.add("a", stepsOf("a", 2)), work.add("b", stepsOf("b", 2)), work.add("c", stepsOf("c", 1))]);
    work.goOn({ leastMs: STEP_MS, share: 0 }, { first: new Set(["b"]) });
    expect(done).toEqual(["b1"]);
    work.finish();
    expect(done).toEqual(["b1", "a1", "a2", "b2", "c1"]);
    expect(await all).toEqual(["a", "b", "c"]);
  });

  it("does what may wait only once nothing else is left", () => {
    for (const name of ["a", "b", "c"]) void work.add(name, stepsOf(name, 1));
    work.goOn({ leastMs: 4 * STEP_MS, share: 0 }, { last: new Set(["a"]) });
    expect(done).toEqual(["b1", "c1", "a1"]);
  });

  it("passes on what goes wrong in one, and goes on with the others", async () => {
    const broken = work.add("broken", breaking());
    const fine = work.add("a", stepsOf("a", 1));
    const failure = expect(broken).rejects.toBeInstanceOf(RangeError);
    work.finish();
    await failure;
    expect(await fine).toBe("a");
  });

  it("does nothing more of what was dropped", () => {
    void work.add("a", stepsOf("a", 5));
    work.goOn(PACE);
    work.drop();
    work.finish();
    expect(done).toHaveLength(2);
  });
});
