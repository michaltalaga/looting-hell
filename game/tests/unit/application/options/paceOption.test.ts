import { describe, expect, it } from "vitest";
import { PaceOption } from "../../../../src/application/options/paceOption";
import type { Pace } from "../../../../src/domain/battle/pace";

const SLOW: Pace = { id: "slow", name: "Slow", speed: 1, gait: "walking" };
const QUICK: Pace = { id: "quick", name: "Quick", speed: 3, gait: "running" };

function settingsOf(kept: readonly (readonly [string, string])[] = []) {
  const values = new Map(kept);
  return { values, read: (key: string) => values.get(key) ?? null, write: (key: string, value: string) => void values.set(key, value) };
}

describe("the pace option", () => {
  it("is the first pace until the player chooses another, which is remembered", () => {
    const settings = settingsOf();
    const option = new PaceOption(settings, [SLOW, QUICK]);
    expect(option.chosen).toBe(SLOW);
    option.choose(QUICK.id);
    expect(option.chosen).toBe(QUICK);
    expect(new PaceOption(settings, [SLOW, QUICK]).chosen).toBe(QUICK);
  });

  it("tells whoever listens of a new pace, until it stops listening", () => {
    const option = new PaceOption(settingsOf(), [SLOW, QUICK]);
    const told: Pace[] = [];
    const stop = option.listen((pace) => told.push(pace));
    option.choose(SLOW.id);
    expect(told, "chosen already").toEqual([]);
    option.choose(QUICK.id);
    stop();
    option.choose(SLOW.id);
    expect(told).toEqual([QUICK]);
  });

  it("takes no pace that isn't on offer, now or from an earlier visit", () => {
    const settings = settingsOf();
    const option = new PaceOption(settings, [SLOW, QUICK]);
    option.choose("a pace since dropped");
    expect(option.chosen).toBe(SLOW);
    expect(settings.values.size).toBe(0);
    option.choose(QUICK.id);
    expect(new PaceOption(settings, [SLOW]).chosen).toBe(SLOW);
    expect(() => new PaceOption(settings, [])).toThrow();
  });
});
