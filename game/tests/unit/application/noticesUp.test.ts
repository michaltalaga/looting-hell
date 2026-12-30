import { describe, expect, it } from "vitest";
import { strategicViewModel } from "../../../src/application/presenters/strategicViewModel";
import type { CampScreenModel } from "../../../src/application/view/viewModel";
import { partsOf } from "../../../src/domain/model/permit";
import type { CampaignState } from "../../../src/domain/model/campaign";
import { context, newCampaign, run } from "../support/fixtures";

const ctx = context();
const [permit] = ctx.theme.permits ?? [];
if (!permit) throw new Error("There is no permit");
const papers = partsOf(permit.id, ctx.theme.loot);
const camp = newCampaign(ctx);
const having = (...milestoneIds: readonly string[]) => run(camp, { type: "setMilestones", milestoneIds }, ctx);
const notices = (state: CampaignState) => (strategicViewModel(state, ctx, { notice: null, busy: false }).screen as CampScreenModel).notices;
const DROLLERY = `drollery ${permit.notice.drollery}`;

describe("the notice of a permit", () => {
  it("hangs at the gate only while its drollery is there", () => {
    expect(notices(camp)).toEqual([]);
    expect(notices(having(DROLLERY)).map(({ id }) => id)).toEqual([permit.id]);
  });

  it("tells of every paper that is needed whether the band has it", () => {
    const [first, ...others] = papers;
    const [notice] = notices(having(DROLLERY, `paper ${first!.id}`));
    expect(notice?.papers.map(({ isHad }) => isHad)).toEqual([true, ...others.map(() => false)]);
    expect(new Set(notice?.papers.map(({ name }) => name)).size).toBe(papers.length);
  });
});
