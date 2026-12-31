import { describe, expect, it } from "vitest";
import { campModel } from "../../../src/application/presenters/campModel";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { context, newCampaign, run } from "../support/fixtures";

const ctx = context(LOOTING_HELL);
const camp = newCampaign(ctx);
const counted = run(camp, { type: "setMilestones", milestoneIds: ["drollery missions-without-a-death"] }, ctx);
const after = (state: CampaignState, battlesPlayed: number, ...deadly: readonly number[]): CampaignState => ({
  ...state,
  warband: { ...state.warband, battlesPlayed, dead: deadly.map((battle, index) => ({ ...state.warband.fighters[0]!, id: `d${index}`, fellIn: { battle, missionId: null } })) },
});

describe("the board that counts missions without a death", () => {
  it("is there only while its drollery is", () => {
    expect(campModel(after(camp, 3), ctx).tally).toBeNull();
    expect(campModel(after(counted, 3), ctx).tally).toMatchObject({ count: 3 });
  });

  it("begins again at 0 after a death, and remembers the best", () => {
    const { tally } = campModel(after(counted, 6, 6), ctx);
    expect(tally?.count).toBe(0);
    expect(tally?.best).toContain("5");
  });
});
