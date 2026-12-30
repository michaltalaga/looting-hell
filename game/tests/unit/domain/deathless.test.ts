import { describe, expect, it } from "vitest";
import { deathlessRun } from "../../../src/domain/model/deathless";
import type { DeadFighter } from "../../../src/domain/model/warband";
import { newCampaign } from "../support/fixtures";

const [somebody] = newCampaign().warband.fighters;
const fellIn = (battle: number): DeadFighter => ({ ...somebody!, fellIn: { battle, missionId: null } });

describe("for how many missions nobody has died", () => {
  it.each([
    ["before the first battle", 0, [], { now: 0, best: 0 }],
    ["while nobody has died yet", 4, [], { now: 4, best: 4 }],
    ["right after somebody fell, and again", 7, [3, 7], { now: 0, best: 3 }],
    ["since two fell in one battle", 9, [3, 3], { now: 6, best: 6 }],
    ["whatever order the dead are in", 10, [8, 2], { now: 2, best: 5 }],
  ])("%s", (_, battlesPlayed, battles, run) => {
    expect(deathlessRun({ battlesPlayed, dead: battles.map(fellIn) })).toEqual(run);
  });

  it("takes no notice of whoever didn't fall in a battle, nor of a band that never remembered its dead", () => {
    expect(deathlessRun({ battlesPlayed: 5, dead: [somebody!] })).toEqual({ now: 5, best: 5 });
    expect(deathlessRun({ battlesPlayed: 5 })).toEqual({ now: 5, best: 5 });
  });
});
