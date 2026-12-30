import { describe, expect, it } from "vitest";
import { epitaphProblems } from "../../../src/application/epitaphCheck";
import type { CampaignContext } from "../../../src/application/campaignContext";
import { campModel } from "../../../src/application/presenters/campModel";
import { applyEvent } from "../../../src/domain/applyEvent";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { Death, Epitaphs } from "../../../src/domain/model/death";
import { AT_HOME, UNTOLD_DEATHS, UNWRITTEN } from "../../../src/domain/model/death";
import type { FellIn } from "../../../src/domain/model/warband";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, newCampaign } from "../support/fixtures";

const LINES: Epitaphs = { greed: ["Went back for {loot}.", "{loot}, of all things."], missed: ["Missed {count} times. The {foe} did not."], [UNWRITTEN]: ["Unwritten."], [AT_HOME]: ["At home."] };
/** The game's own theme, whose lines are checked against the rules, but for these. */
const ctx: CampaignContext = { ...context(), theme: { ...LOOTING_HELL, epitaphs: LINES } };
const GREED: Death = { kind: "greed", of: { loot: "the candlestick" } };

/** A band whose dead are as many as these, who fell so, or in no battle. */
function burying(...fell: readonly (Omit<FellIn, "battle" | "missionId"> | null)[]): CampaignState {
  const camp = newCampaign(ctx);
  const [first] = camp.warband.fighters;
  const dead = fell.map((how, index) => ({ ...(first ?? expect.fail("Nobody there")), id: `d${index}`, ...(how && { fellIn: { battle: 1, missionId: null, ...how } }) }));
  return { ...camp, warband: { ...camp.warband, dead } };
}
const switchedOn = (state: CampaignState) => applyEvent(state, { type: "drollerySwitchedOn", drolleryId: "epitaphs" });
const onGraves = (state: CampaignState) => campModel(state, ctx).dead.map(({ epitaph }) => epitaph);

describe("what is written on the graves", () => {
  it("is nothing before somebody has begun to write it, and then on every one of them", () => {
    const state = burying({ death: GREED }, {}, null);
    expect(onGraves(state)).toEqual([null, null, null]);
    expect(onGraves(switchedOn(state))).toEqual(["Went back for the candlestick.", "Unwritten.", "At home."]);
    expect(campModel(switchedOn(state), ctx).roster.every(({ epitaph }) => epitaph === null)).toBe(true);
  });

  it("differs for those who died alike, for as long as there are lines, and stays as it is when somebody else dies", () => {
    const [one, two] = onGraves(switchedOn(burying({ death: GREED }, { death: GREED })));
    expect(onGraves(switchedOn(burying({ death: GREED }, { death: GREED }, { death: GREED })))).toEqual([one, two, one]);
    expect(two).toBe("The candlestick, of all things.");
  });

  it("puts names and numbers as within a sentence", () => {
    expect(onGraves(switchedOn(burying({ death: { kind: "missed", of: { count: 3, foe: "Horned warden" } } })))).toEqual(["Missed three times. The horned warden did not."]);
  });

  it("is nothing for a death that a theme has no line for", () => {
    expect(onGraves(switchedOn(burying({ death: { kind: "of old age", of: {} } })))).toEqual([null]);
  });
});

describe("a theme's lines for graves", () => {
  const ways = [{ kind: "greed", names: ["loot"] }];
  const untold = Object.fromEntries(UNTOLD_DEATHS.map((kind) => [kind, ["Untold."]]));

  it("cover every way to die, and ask for nothing that isn't known", () => {
    expect(epitaphProblems({ ...untold, greed: ["Went back for {loot}."] }, ways)).toEqual([]);
    expect(epitaphProblems({ ...untold, greed: [] }, ways)).toHaveLength(1);
    expect(epitaphProblems({ ...untold, greed: ["Went back for {loot}."], boredom: ["Was bored."] }, ways)).toHaveLength(1);
    expect(epitaphProblems({ ...untold, greed: ["The {foe} got there first."] }, ways)).toHaveLength(1);
    expect(epitaphProblems({ greed: ["Went back for {loot}."] }, ways)).toHaveLength(UNTOLD_DEATHS.length);
  });
});
