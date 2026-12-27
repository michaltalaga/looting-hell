import { describe, expect, it, vi } from "vitest";
import { ChoiceOption } from "../../../../src/application/options/choiceOption";

const SLOW = { id: "slow" };
const QUICK = { id: "quick" };
const SETTING = "pace";

function settingsOf() {
  const values = new Map<string, string>();
  return { values, read: (key: string) => values.get(key) ?? null, write: (key: string, value: string) => void values.set(key, value) };
}

describe("an option that is one of a few", () => {
  it("is the first until the player chooses another, which is remembered", () => {
    const settings = settingsOf();
    const option = new ChoiceOption(settings, SETTING, [SLOW, QUICK]);
    expect(option.chosen).toBe(SLOW);
    option.choose(QUICK.id);
    expect(option.chosen).toBe(QUICK);
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK]).chosen).toBe(QUICK);
    expect(new ChoiceOption(settings, "another", [SLOW, QUICK]).chosen).toBe(SLOW);
  });

  it("is the usual one until then, where that isn't the first", () => {
    const settings = settingsOf();
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK], null, QUICK.id).chosen).toBe(QUICK);
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK], SLOW.id, QUICK.id).chosen).toBe(SLOW);
    settings.write(SETTING, SLOW.id);
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK], null, QUICK.id).chosen).toBe(SLOW);
  });

  it("starts with the one asked for, if it is on offer, which isn't remembered as chosen until the player chooses it", () => {
    const settings = settingsOf();
    const option = new ChoiceOption(settings, SETTING, [SLOW, QUICK], QUICK.id);
    expect(option.chosen).toBe(QUICK);
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK], "unknown").chosen).toBe(SLOW);
    option.choose(QUICK.id);
    expect(new ChoiceOption(settings, SETTING, [SLOW, QUICK]).chosen).toBe(QUICK);
  });

  it("starts with the one that took the place of what was asked for or remembered", () => {
    const settings = settingsOf();
    const brisk = { id: "brisk", insteadOf: [QUICK.id] };
    expect(new ChoiceOption(settings, SETTING, [SLOW, brisk], QUICK.id).chosen).toBe(brisk);
    settings.write(SETTING, QUICK.id);
    expect(new ChoiceOption(settings, SETTING, [SLOW, brisk]).chosen).toBe(brisk);
  });

  it("tells whoever listens when it changes, and only then, until they stop listening", () => {
    const option = new ChoiceOption(settingsOf(), SETTING, [SLOW, QUICK]);
    const told = vi.fn();
    const stop = option.listen(told);
    option.choose(SLOW.id);
    expect(told, "chosen already").not.toHaveBeenCalled();
    option.choose(QUICK.id);
    stop();
    option.choose(SLOW.id);
    expect(told).toHaveBeenCalledExactlyOnceWith(QUICK);
  });

  it("takes nothing that isn't on offer, now or from an earlier visit", () => {
    const settings = settingsOf();
    const option = new ChoiceOption(settings, SETTING, [SLOW, QUICK]);
    option.choose("since dropped");
    expect(option.chosen).toBe(SLOW);
    expect(settings.values.size).toBe(0);
    option.choose(QUICK.id);
    expect(new ChoiceOption(settings, SETTING, [SLOW]).chosen).toBe(SLOW);
    expect(() => new ChoiceOption(settings, SETTING, [])).toThrow(Error);
  });
});
