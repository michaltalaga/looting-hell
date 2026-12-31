import { describe, expect, it } from "vitest";
import type { BattleMoment } from "../../../../../src/application/view/battle/battleToShow";
import { PauseAtHit } from "../../../../../src/presentation/battle/blows/pauseAtHit";

const blow = (wounds: number): BattleMoment => ({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds, isCritical: false });

/** For how long it stands still in all, looked at in frames this long. */
function standsStill(pause: PauseAtHit, frame = 1 / 60): number {
  let all = 0;
  for (let time = 0; time < 1; time += frame) all += pause.take(frame);
  return all;
}

describe("the pause at a hit", () => {
  it("holds the battle for a moment as a blow wounds, as long however slow the machine, and then lets it go on", () => {
    const pause = new PauseAtHit();
    expect(standsStill(pause)).toBe(0);
    pause.hear(blow(2));
    const held = standsStill(pause);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan(0.25);
    expect(standsStill(pause)).toBe(0);
    pause.hear(blow(2));
    expect(standsStill(pause, 0.5)).toBeCloseTo(held);
  });

  it("holds nothing up for a miss, and is no longer for several at once", () => {
    const pause = new PauseAtHit();
    pause.hear(blow(0));
    expect(standsStill(pause)).toBe(0);
    pause.hear(blow(1));
    const held = standsStill(pause);
    for (const wounds of [3, 4, 5]) pause.hear(blow(wounds));
    expect(standsStill(pause)).toBeCloseTo(held);
  });
});
