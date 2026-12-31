import { describe, expect, it } from "vitest";
import { findsThere } from "../../../src/application/presenters/findsThere";
import { applyEvent } from "../../../src/domain/applyEvent";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { FindDefinition } from "../../../src/domain/model/find";
import { context, newCampaign, run, withDrolleries } from "../support/fixtures";

const drollery = (id: string) => ({ id, name: id, tells: "", chance: 1 });
const FINDS: readonly FindDefinition[] = [
  { id: "boot", drollery: "digs", ofTheDead: true, name: "A boot of {dead}", story: "{dead} had two." },
  { id: "horn", drollery: "goes", name: "A horn", story: "" },
  { id: "ham", drollery: "robs", name: "A ham", story: "" },
];
const ctx = context({ ...withDrolleries(["digs", "goes", "robs"].map(drollery)), finds: FINDS });
const camp = newCampaign(ctx);
const having = (state: CampaignState, ...ids: readonly string[]) => run(state, { type: "setMilestones", milestoneIds: ids.map((id) => `drollery ${id}`) }, ctx);
const wanted = (state: CampaignState) => findsThere(state, ctx).filter(({ isWanted }) => isWanted).map(({ kind }) => kind);

describe("what a camp's stray may bring", () => {
  it("is nothing new while none of its errands is there", () => {
    expect(wanted(camp)).toEqual([]);
  });

  it("is what the errands there now are after, and nothing of the others", () => {
    expect(wanted(having(camp, "goes"))).toEqual(["horn"]);
    expect(wanted(having(camp, "goes", "robs"))).toEqual(["horn", "ham"]);
  });

  it("is still told of once its errand is over, as it may lie there from before", () => {
    const during = findsThere(having(camp, "goes"), ctx);
    expect(findsThere(camp, ctx)).toEqual(during.map((find) => ({ ...find, isWanted: false })));
  });

  it("is something of each of the dead, told by their name", () => {
    const [one, other] = camp.warband.fighters.slice(-2);
    const buried = [one!, other!].reduce((state, { id }) => applyEvent(state, { type: "fighterDied", fighterId: id }), camp);
    const finds = findsThere(having(buried, "digs"), ctx).filter(({ kind }) => kind === "boot");
    expect(finds.map(({ whose }) => whose)).toEqual([one!, other!].map(({ id }) => id));
    expect(new Set(finds.map(({ id }) => id)).size).toBe(2);
    for (const [index, { name }] of [one!, other!].entries()) for (const words of [finds[index]!.name, finds[index]!.story]) expect(words).toContain(name);
  });
});
