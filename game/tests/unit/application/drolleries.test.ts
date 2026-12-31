import { describe, expect, it } from "vitest";
import { MILESTONES, milestonesModel } from "../../../src/application/debug/milestones";
import { dangerOf, MOST_DANGER } from "../../../src/application/danger";
import { drolleriesNow, isDrolleryNow } from "../../../src/application/drolleries/drolleries";
import { OCCASIONS } from "../../../src/application/drolleries/occasions";
import { strategicViewModel } from "../../../src/application/presenters/strategicViewModel";
import { applyEvent } from "../../../src/domain/applyEvent";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { Drollery } from "../../../src/domain/model/drollery";
import type { RandomSource } from "../../../src/domain/ports/randomSource";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { attempt, context, DEFAULT_SEED, mustered, newCampaign, report, run, withDrolleries } from "../support/fixtures";

const drollery = (id: string, more: Partial<Drollery> = {}): Drollery => ({ id, name: `The ${id}`, tells: `See the ${id}.`, chance: 1, ...more });
const DROLLERIES = [drollery("ghost"), drollery("digger", { needs: "grave" }), drollery("mourner", { suits: "grave" })];
const WHIMS: RandomSource = { next: () => 0 };
const contextWith = (whims: RandomSource | null = WHIMS) => context(withDrolleries(DROLLERIES), new SeededRandom(DEFAULT_SEED), whims);

const ctx = contextWith();
const camp = newCampaign(ctx);
const switchOn = (state: CampaignState, ...ids: readonly string[]) => run(state, { type: "setMilestones", milestoneIds: ids.map((id) => `drollery ${id}`) }, ctx);
const bury = (state: CampaignState) => applyEvent(state, { type: "fighterDied", fighterId: state.warband.fighters.at(-1)?.id ?? "" });
const afterBattle = (state: CampaignState, whims: RandomSource | null = WHIMS) => {
  const here = contextWith(whims);
  const team = mustered(here, { ...state, phase: "camp" });
  return run(team, { type: "recordBattle", report: report(team) }, here);
};

describe("drolleries in a campaign", () => {
  it("has none before the first battle, or in a game saved before there were any", () => {
    expect(drolleriesNow(camp, ctx)).toEqual([]);
  });

  it("has them turn up with a battle, and the same ones until the next", () => {
    const once = afterBattle(camp);
    expect(drolleriesNow(once, ctx)).toContain("ghost");
    const home = run(once, { type: "enterCamp" }, ctx);
    expect(drolleriesNow(home, ctx)).toEqual(drolleriesNow(once, ctx));
    expect(drolleriesNow(afterBattle(home), ctx)).not.toContain("ghost");
  });

  it("rolls dice of their own, so that the battle comes to the same with or without them", () => {
    const { drolleries: _some, ...withThem } = afterBattle(camp);
    expect(withThem).toEqual(afterBattle(camp, null));
  });

  it("shows nothing of one that needs what there isn't, nor by chance of one that doesn't suit", () => {
    const there = afterBattle(camp);
    expect(drolleriesNow(there, ctx)).toEqual(["ghost"]);
    expect(drolleriesNow(bury(there), ctx)).toEqual(["ghost", "digger", "mourner"]);
  });

  it("tells every screen of them, and what follows a battle", () => {
    const there = afterBattle(camp);
    for (const phase of ["camp", "muster", "aftermath"] as const) expect(strategicViewModel({ ...there, phase }, ctx, { notice: null, busy: false }).screen, phase).toMatchObject({ drolleries: ["ghost"] });
  });
});

describe("a dangerous mission", () => {
  const isDangerous = (state: CampaignState) => OCCASIONS.find(({ id }) => id === "dangerous-mission")!.isNow(state, ctx);

  it("is one of the hardest that the band has picked, and none before that", () => {
    const picked = ctx.theme.missions.map(({ id, guards }) => ({ danger: dangerOf(guards, ctx), dangerous: isDangerous({ ...camp, phase: "muster", missionId: id }) }));
    expect(isDangerous(camp)).toBe(false);
    expect(new Set(picked.map(({ dangerous }) => dangerous)).size).toBe(2);
    const [hardest, easiest] = [Math.min(...picked.filter(({ dangerous }) => dangerous).map(({ danger }) => danger)), Math.max(...picked.filter(({ dangerous }) => !dangerous).map(({ danger }) => danger))];
    expect(hardest).toBeGreaterThan(easiest);
    expect(hardest).toBeLessThan(MOST_DANGER);
  });
});

describe("a drollery that comes with another", () => {
  const JOKE = drollery("joke", { needs: "grave" });
  const [forGood, forOne] = ([["host", "for-good"], ["guest", 1]] as const).map(([id, lasts]): Drollery => ({ id, name: id, tells: id, follows: JOKE.id, lasts }));
  const theirs = (whims: RandomSource | null) => context(withDrolleries([JOKE, forGood!, forOne!]), new SeededRandom(DEFAULT_SEED), whims);
  const fight = (state: CampaignState, whims: RandomSource | null = WHIMS) => {
    const here = theirs(whims);
    const team = mustered(here, { ...state, phase: "camp" });
    return run(team, { type: "recordBattle", report: report(team) }, here);
  };
  const now = (state: CampaignState) => drolleriesNow(state, theirs(WHIMS));

  it("is there as soon as there is anything to see of that one, and stays for as long as it lasts once that is gone", () => {
    const before = fight(newCampaign(theirs(WHIMS)));
    // It has turned up, but nobody sees it without a grave.
    expect(now(before)).toEqual([]);
    const seen = bury(before);
    expect(now(seen)).toEqual(["joke", "host", "guest"]);
    const next = fight(seen);
    expect(now(next)).toEqual(["host", "guest"]);
    expect(now(fight(next))).toEqual(["joke", "host", "guest"]);
    expect(now(fight(fight(next)))).toEqual(["host", "guest"]);
  });

  it("never comes by itself, or where nothing was to be seen of the other", () => {
    expect(now(fight(fight(newCampaign(theirs(WHIMS)))))).toEqual([]);
  });

  it("comes with one that an admin switched on too, and stays where nothing is left to chance", () => {
    const on = applyEvent(bury(newCampaign(theirs(null))), { type: "drollerySwitchedOn", drolleryId: JOKE.id });
    expect(now(on)).toEqual(["joke", "host", "guest"]);
    const after = fight(on, null);
    expect(now(applyEvent(after, { type: "drollerySwitchedOff", drolleryId: JOKE.id }))).toEqual(["host", "guest"]);
    expect(now(applyEvent(applyEvent(after, { type: "drollerySwitchedOff", drolleryId: JOKE.id }), { type: "drollerySwitchedOff", drolleryId: "host" }))).toEqual(["guest"]);
  });
});

describe("an admin's switch", () => {
  it("has one there at once and for good, whatever chance makes of the others", () => {
    const on = switchOn(camp, "ghost");
    expect(drolleriesNow(on, ctx)).toEqual(["ghost"]);
    expect(isDrolleryNow("ghost", afterBattle(afterBattle(on)), ctx)).toBe(true);
    expect(drolleriesNow(switchOn(on), ctx)).toEqual([]);
  });

  it("overrules that it doesn't suit, but not that it can't be", () => {
    expect(drolleriesNow(switchOn(camp, "digger", "mourner"), ctx)).toEqual(["mourner"]);
    expect(drolleriesNow(switchOn(bury(camp), "digger", "mourner"), ctx)).toEqual(["digger", "mourner"]);
  });

  it("sends away one that chance has there, and changes nothing where all is so already", () => {
    const there = afterBattle(camp);
    expect(drolleriesNow(switchOn(there), ctx)).toEqual([]);
    const lit = MILESTONES.flatMap(({ of }) => of(there, ctx)).filter((milestone) => milestone.isOn(there));
    const outcome = attempt(there, { type: "setMilestones", milestoneIds: lit.map(({ id }) => id) }, ctx);
    expect(lit.length).toBeGreaterThanOrEqual(DROLLERIES.length);
    expect(outcome).toMatchObject({ ok: true, events: [] });
  });

  it("is lit for those there, and says what there is to see and what it needs", () => {
    const choices = (state: CampaignState) => milestonesModel(MILESTONES, state, ctx)?.groups.flatMap((group) => group.choices).filter(({ id }) => id.startsWith("drollery")) ?? [];
    expect(choices(camp).map(({ isOn }) => isOn)).toEqual([false, false, false]);
    expect(choices(switchOn(camp, "ghost")).map(({ isOn }) => isOn)).toEqual([true, false, false]);
    const [ghost, digger] = choices(camp);
    expect(ghost?.outcome).toBe("See the ghost.");
    expect(digger?.outcome).toContain("grave");
    expect(choices(bury(camp))[1]?.outcome).not.toContain("grave");
  });
});
