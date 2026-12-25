import { describe, expect, it } from "vitest";
import type { Act, Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { Performer } from "../../../../../src/presentation/camp/onFoot/performer";
import { POSES } from "../../../../../src/presentation/camp/road/poses";

const at = (x: number): Stance => ({ x, z: 0, turn: 0, pose: POSES.stand });
/** Goes a metre a second from one place, for so long. */
const goes = (from: number, lasts: number): Act => ({ lasts, at: (seconds) => at(from + seconds) });

describe("somebody doing one thing after another", () => {
  it("goes on with what they are at until a moment, and then does something else in its place", () => {
    const performer = new Performer(at(0));
    performer.thereafter(1, goes(0, 4), goes(4, 4));
    expect(performer.from(3, goes(100, 2))).toBe(5);
    expect([0, 2, 2.9, 3.5, 5, 9].map((now) => performer.at(now).x)).toEqual([0, 1, expect.closeTo(1.9), 100.5, 102, 102]);
  });

  it("stands as they were left in between, where the moment comes after all they had to do", () => {
    const performer = new Performer(at(0));
    performer.thereafter(0, goes(0, 1));
    performer.from(5, goes(50, 1));
    expect([1, 4, 5.5].map((now) => performer.at(now).x)).toEqual([1, 1, 50.5]);
  });
});
