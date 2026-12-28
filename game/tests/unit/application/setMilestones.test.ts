import { describe, expect, it } from "vitest";
import { MILESTONES, milestonesModel } from "../../../src/application/debug/milestones";
import { missionsOffered } from "../../../src/application/queries";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { StashedItem } from "../../../src/domain/model/loot";
import { DIVINE } from "../../../src/themes/divine/divineTheme";
import { attempt, context, firstMission, inPhase, newCampaign, refusalOf, run } from "../support/fixtures";

const ctx = context();
const camp = newCampaign(ctx);
const set = (state: CampaignState, ...milestoneIds: readonly string[]) => run(state, { type: "setMilestones", milestoneIds }, ctx);
const holding = (...stash: readonly StashedItem[]): CampaignState => ({ ...camp, warband: { ...camp.warband, stash } });

interface Way {
  readonly name: string;
  readonly lootId: string;
  readonly id: string;
}

/** What opens the first three of hell's shut levels, from the top. */
const [first, second, third] = [1, 2, 3].map((depth) => {
  const level = ctx.theme.hell?.[depth];
  if (!level?.barrier) throw new Error(`No shut level ${depth}`);
  return { name: level.name, lootId: level.barrier.lootId, id: `relic ${level.barrier.lootId}` };
}) as [Way, Way, Way];
const mission = firstMission(ctx, camp);
const done = `mission ${mission.id}`;

const openLevels = ({ warband }: CampaignState) => ctx.hell.levelsFor(warband).filter(({ isOpen }) => isOpen).length;
const isOffered = (state: CampaignState) => missionsOffered(ctx, state).some(({ id }) => id === mission.id);

describe("setting what a band has behind it", () => {
  it("gives relics, which open hell's levels as those won do, and takes them away again", () => {
    expect(openLevels(camp)).toBe(1);
    const further = set(camp, first.id, second.id);
    expect(further.warband.stash).toEqual([{ lootId: first.lootId, amount: 1 }, { lootId: second.lootId, amount: 1 }]);
    expect(openLevels(further)).toBe(3);
    const back = set(further, second.id);
    expect(back.warband.stash).toEqual([{ lootId: second.lootId, amount: 1 }]);
    expect(openLevels(back)).toBe(1);
  });

  it("takes away a relic it has twice, and leaves alone those it keeps and whatever else it has", () => {
    const cloak = { lootId: "gilded-lead-cloak", amount: 2 };
    const rich = holding({ lootId: first.lootId, amount: 2 }, cloak, { lootId: second.lootId, amount: 3 });
    expect(set(rich, second.id).warband.stash).toEqual([cloak, { lootId: second.lootId, amount: 3 }]);
  });

  it("has a mission done, which leaves the board with nothing gained by it, and undone, which brings it back", () => {
    expect(isOffered(camp)).toBe(true);
    const after = set(camp, done);
    expect(isOffered(after)).toBe(false);
    expect(after).toMatchObject({ funds: camp.funds, warband: { battlesPlayed: 0, stash: [] } });
    expect(isOffered(set(after))).toBe(true);
  });

  it("leaves alone the raids a band has done, of which nobody is asked", () => {
    const raided = { ...camp, warband: { ...camp.warband, missionsDone: ["toll-gate", mission.id] } };
    expect(set(raided).warband.missionsDone).toEqual(["toll-gate"]);
  });

  it("does so on any screen, all in one step, and nothing where all is so already", () => {
    for (const phase of ["camp", "board", "map", "muster", "aftermath"] as const) expect(openLevels(set(inPhase(camp, phase), first.id))).toBe(2);
    const events = (state: CampaignState, ...milestoneIds: readonly string[]) => {
      const outcome = attempt(state, { type: "setMilestones", milestoneIds }, ctx);
      return outcome.ok ? outcome.events.map(({ type }) => type) : expect.fail("refused");
    };
    expect(events(holding({ lootId: first.lootId, amount: 1 }), done)).toEqual(["lootLost", "missionDone"]);
    expect(events(set(camp, first.id, done), first.id, done)).toEqual([]);
  });

  it("refuses what there isn't, and what a band doesn't keep", () => {
    for (const id of ["relic of-nobody", "relic mammons-gold", "mission toll-gate"]) expect(refusalOf(attempt(camp, { type: "setMilestones", milestoneIds: [first.id, id] }, ctx)).code).toBe("unknownMilestone");
  });
});

describe("what of it there is to choose from", () => {
  const choices = (state: CampaignState) => milestonesModel(MILESTONES, state, ctx)?.groups.flatMap((group) => group.choices) ?? [];
  const outcome = (state: CampaignState, id: string) => choices(state).find((choice) => choice.id === id)?.outcome;

  it("is every relic there is and every mission done but once, those the band has lit", () => {
    const ids = choices(camp).map(({ id }) => id);
    expect(new Set(ids)).toEqual(new Set([...ctx.theme.loot.filter(({ kept }) => kept).map(({ id }) => `relic ${id}`), ...missionsOffered(ctx, camp).map(({ id }) => `mission ${id}`)]));
    expect(ids).toHaveLength(new Set(ids).size);
    expect(choices(camp).some(({ isOn }) => isOn)).toBe(false);
    expect(choices(set(camp, second.id, done)).filter(({ isOn }) => isOn).map(({ id }) => id)).toEqual([second.id, done]);
  });

  it("says which level a relic opens, and which are shut again without it", () => {
    expect(outcome(camp, first.id)).toContain(first.name);
    // Those above it are still shut.
    expect(outcome(camp, third.id)).toMatch(new RegExp(`${third.name}.*once`));
    expect(outcome(set(camp, first.id, second.id), third.id)).not.toContain("once");
    const all = set(camp, first.id, second.id, third.id);
    for (const { name } of [first, second, third]) expect(outcome(all, first.id)).toContain(name);
    expect(outcome(all, third.id)).not.toContain(second.name);
  });

  it("is nothing in a theme without any, and nothing for whoever isn't given it", () => {
    const divine = context(DIVINE);
    const headings = milestonesModel(MILESTONES, newCampaign(divine), divine)?.groups.map(({ heading }) => heading) ?? [];
    expect(headings).not.toContain("Relics");
    expect(milestonesModel([], camp, ctx)).toBeNull();
  });
});
