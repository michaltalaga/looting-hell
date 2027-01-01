import { describe, expect, it } from "vitest";
import { boardModel } from "../../../src/application/presenters/boardModel";
import { campModel } from "../../../src/application/presenters/campModel";
import { mapModel } from "../../../src/application/presenters/mapModel";
import { encounterOf, missionsOffered } from "../../../src/application/queries";
import { createCampaign } from "../../../src/application/newCampaign";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { Newcomer } from "../../../src/domain/model/growth";
import type { Theme } from "../../../src/domain/model/theme";
import { GATE_FIRST, READY_BAND } from "../../../src/rules/starts/bandStarts";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { attempt, context, newCampaign, refusalOf, report, run, sendEveryone, withFunds } from "../support/fixtures";

const ctx = context();
const plan = LOOTING_HELL.home.growth!;
const MOB = plan.warbands![0]!;
const RICH = 10_000;
const firstDay = withFunds(createCampaign(ctx, MOB, READY_BAND), RICH);
const WITHOUT_A_THING = plan.newcomers.find(({ needs }) => !needs)!;
const [FIRST, SECOND] = plan.newcomers.filter(({ needs }) => needs) as [Newcomer, Newcomer];

const isNeedless = (improvementId: string) => plan.newcomers.some((newcomer) => newcomer.improvementId === improvementId && !newcomer.needs);
const thingOf = ({ needs }: Newcomer) => needs!.lootId;
const raidAt = (districtId: string, { warband }: CampaignState) => ctx.hell.knownTo(warband).levels.flatMap(({ districts }) => districts).find(({ district }) => district.id === districtId)!.raid;
const here = (state: CampaignState) => state.home.growth?.here ?? [];
/** One more mission, which brings home these things alone and costs nobody anything, and back to camp. */
function afterMission(state: CampaignState, brought: readonly string[] = [], missionId = raidAt("mammons-diggings", state).id): CampaignState {
  const gone = sendEveryone(ctx, run(state, { type: "chooseMission", missionId }, ctx));
  const by = gone.musterSelection[0]!;
  const fought = run(gone, { type: "recordBattle", report: report(gone, { loot: brought.map((lootId) => ({ lootId, amount: 1, by })) }) }, ctx);
  return withFunds(run(fought, { type: "enterCamp" }, ctx), RICH);
}
const after = (missions: number, state = firstDay): CampaignState => (missions === 0 ? state : after(missions - 1, afterMission(state)));
const raise = (state: CampaignState, { improvementId }: Newcomer) => run(state, { type: "raise", improvementId }, ctx);
const known = (state: CampaignState) => campModel(state, ctx).improvements.map(({ improvementId }) => improvementId);
/** As soon as somebody has turned up, with everything built by then that nothing has to be brought for. */
function onceThereIs({ improvementId: wanted }: Newcomer): CampaignState {
  let state = firstDay;
  while (!here(state).includes(wanted)) {
    for (const improvementId of here(state)) if (isNeedless(improvementId) && !state.home.levels[improvementId]) state = run(state, { type: "raise", improvementId }, ctx);
    state = afterMission(state);
  }
  return state;
}
const cardOf = (state: CampaignState, { improvementId }: Newcomer) => campModel(state, ctx).improvements.find((card) => card.improvementId === improvementId)!;

describe("a camp on its first day", () => {
  it("is none yet: nobody is there but the band, nothing is built, and there is no word of what may be", () => {
    for (const start of [READY_BAND, GATE_FIRST]) {
      const state = createCampaign(ctx, MOB, start);
      expect([here(state), Object.keys(state.home.levels), known(state)]).toEqual([[], [], []]);
      expect(campModel(state, ctx).place).toMatchObject({ hasCamp: false });
    }
    expect(refusalOf(attempt(firstDay, { type: "raise", improvementId: FIRST.improvementId }, ctx))).toEqual({ code: "nobodyForIt", improvementId: FIRST.improvementId });
  });

  it("offers no mission of somebody who has yet to turn up", () => {
    const away = plan.newcomers.map(({ villager }) => villager);
    const wantedBy = (state: CampaignState) => missionsOffered(ctx, state).flatMap(({ client }) => client ?? []);
    expect(wantedBy(firstDay).filter((client) => away.includes(client))).toEqual([]);
    expect(wantedBy(newCampaign(ctx)).filter((client) => away.includes(client))).not.toEqual([]);
  });

  it("has no missions at all before the first of them has, and some from then on", () => {
    const offered = (state: CampaignState) => [campModel(state, ctx).missions.length > 0, campModel(state, ctx).toMissions !== null];
    expect(offered(firstDay)).toEqual([false, false]);
    expect(offered(after(1))).toEqual([true, true]);
    expect(campModel(after(1), ctx).place).toMatchObject({ hasCamp: true });
    expect(offered(newCampaign(ctx))).toEqual([true, true]);
  });

  it("is still to come while the gate is fought for, which brings nobody", () => {
    const state = createCampaign(ctx, MOB, GATE_FIRST);
    const won = run(state, { type: "recordBattle", report: report(state, { fighters: state.warband.fighters.map(({ id }) => id) }) }, ctx);
    expect(here(run(won, { type: "enterCamp" }, ctx))).toEqual(here(state));
  });
});

describe("somebody new in the camp", () => {
  it("turns up after each mission, one by one in their order, until as many wait as the player may choose among", () => {
    const [one, two, three] = [after(1), after(2), after(3)];
    expect(here(one)).toEqual([...here(firstDay), plan.newcomers[0]!.improvementId]);
    expect(here(two)).toEqual([...here(one), plan.newcomers[1]!.improvementId]);
    expect(here(three)).toEqual(here(two));
    expect(here(afterMission(raise(three, WITHOUT_A_THING)))).toEqual([...here(two), plan.newcomers[2]!.improvementId]);
  });

  it("is whoever heals the wounded before anybody else while there are some, and comes in turn when there are none", () => {
    const healer = plan.newcomers.find(({ healsWounded }) => healsWounded)!.improvementId;
    const rules = ctx.growthRulesFor(MOB);
    const { fighters } = firstDay.warband;
    const wounded = fighters.map((one, index) => (index === 1 ? { ...one, condition: { kind: "recovering", injuryId: "broken-arm", battlesToMiss: 1 } as const } : one));
    expect(rules.afterMission(firstDay.home, { fighters }).newcomer).toBe(plan.newcomers[0]!.improvementId);
    expect(plan.newcomers[0]!.improvementId).not.toBe(healer);
    expect(rules.afterMission(firstDay.home, { fighters: wounded }).newcomer).toBe(healer);
    expect(rules.afterMission(after(1).home, { fighters: wounded }).newcomer).toBe(healer);
  });

  it("is told of as new in the camp they come to, and no more after the next mission", () => {
    expect(cardOf(after(1), WITHOUT_A_THING).waiting).toMatchObject({ villagerId: WITHOUT_A_THING.villager, asks: WITHOUT_A_THING.asks, isNew: true, thing: null });
    expect(cardOf(after(2), WITHOUT_A_THING).waiting?.isNew).toBe(false);
    expect(cardOf(raise(after(1), WITHOUT_A_THING), WITHOUT_A_THING).waiting).toBeNull();
  });

  it("has nothing else to say than what they came for before that is built, and is there for it all along", () => {
    const [waiting, built] = [after(1), raise(after(1), WITHOUT_A_THING)];
    const talk = (state: CampaignState) => campModel(state, ctx).talkOfTheCamp[WITHOUT_A_THING.villager];
    expect([talk(waiting), talk(built)]).toEqual([[WITHOUT_A_THING.asks], undefined]);
    expect([waiting, built].map((state) => cardOf(state, WITHOUT_A_THING).comer)).toEqual([WITHOUT_A_THING.villager, WITHOUT_A_THING.villager]);
  });

  it("turns up in the end for everything there is, where each of them is helped", () => {
    let state = firstDay;
    for (let mission = 0; mission < 2 * LOOTING_HELL.home.improvements.length; mission += 1) {
      state = afterMission(state, plan.newcomers.flatMap((newcomer) => (newcomer.needs && here(state).includes(newcomer.improvementId) ? [thingOf(newcomer)] : [])));
      for (const improvementId of here(state)) {
        const built = state.home.levels[improvementId] ? null : attempt(state, { type: "raise", improvementId }, ctx);
        if (built?.ok) state = built.state;
      }
    }
    expect(new Set(known(state))).toEqual(new Set(ctx.homeRulesFor(MOB).improvements().map(({ id }) => id)));
    expect(state.home.growth?.site).toBe(plan.sites.length - 1);
  });
});

describe("a thing that somebody in the camp waits for", () => {
  const waiting = onceThereIs(FIRST);
  const raid = raidAt(FIRST.needs!.districtId, waiting);

  it("keeps what they want from being built until it is brought, however much gold there is", () => {
    const command = { type: "raise", improvementId: FIRST.improvementId } as const;
    expect(refusalOf(attempt(waiting, command, ctx))).toEqual({ code: "lacksThing", lootId: thingOf(FIRST) });
    expect(cardOf(waiting, FIRST)).toMatchObject({ waiting: { thing: { lootId: thingOf(FIRST), isHere: false } }, action: { enabled: false } });
    const brought = afterMission(waiting, [thingOf(FIRST)], raid.id);
    expect(cardOf(brought, FIRST)).toMatchObject({ waiting: { thing: { isHere: true } }, action: { enabled: true } });
    expect(raise(brought, FIRST).home.levels[FIRST.improvementId]).toBe(1);
  });

  it("is to be had on whatever raid goes on where it is, from the day they ask until it is brought", () => {
    const wanted = (state: CampaignState) => encounterOf(ctx, raidAt(FIRST.needs!.districtId, state), state).wanted;
    expect(wanted(after(1))).toBeUndefined();
    expect(wanted(waiting)).toEqual([thingOf(FIRST)]);
    const left = afterMission(waiting, [], raid.id);
    expect(raidAt(FIRST.needs!.districtId, left).id).not.toBe(raid.id);
    expect(wanted(left)).toEqual([thingOf(FIRST)]);
    expect(wanted(afterMission(waiting, [thingOf(FIRST)], raid.id))).toBeUndefined();
  });

  it("is asked for on the board and marked on the map, and both lead to that raid", () => {
    const { missions } = boardModel(waiting, ctx);
    expect(missions[0]).toMatchObject({ missionId: raid.id, name: FIRST.needs!.errand.name, print: thingOf(FIRST), action: { enabled: true } });
    const sought = (state: CampaignState) => mapModel(state, ctx).levels.flatMap(({ districts }) => districts).flatMap(({ districtId, sought: thing }) => (thing ? [[districtId, thing.lootId]] : []));
    expect(sought(waiting)).toEqual([[FIRST.needs!.districtId, thingOf(FIRST)]]);
    const brought = afterMission(waiting, [thingOf(FIRST)], raid.id);
    expect(boardModel(brought, ctx).missions.some(({ name }) => name === FIRST.needs!.errand.name)).toBe(false);
    expect(sought(brought).flat()).not.toContain(thingOf(FIRST));
  });

  it("is kept and never sold, and goes to whoever asked for it", () => {
    const brought = afterMission(waiting, [thingOf(FIRST)], raid.id);
    expect(brought.warband.stash).toContainEqual({ lootId: thingOf(FIRST), amount: 1 });
    expect(campModel(brought, ctx).lastBattle.haul?.loot).toMatchObject([{ lootId: thingOf(FIRST), funds: 0, takenTo: FIRST.improvementId, inBothArms: true }]);
  });

  it("lies ready where it is to be built with until it is", () => {
    const readyFor = (state: CampaignState) => campModel(state, ctx).stowed.filter(({ ownerId }) => ownerId === FIRST.improvementId);
    const brought = afterMission(waiting, [thingOf(FIRST)], raid.id);
    const { prop: propId } = LOOTING_HELL.loot.find(({ id }) => id === thingOf(FIRST))!.carried!;
    expect([waiting, brought, raise(brought, FIRST)].map(readyFor)).toEqual([[], [{ id: thingOf(FIRST), ownerId: FIRST.improvementId, propId }], []]);
  });

  it("is what its card leads to, only as long as it is missing", () => {
    const brought = afterMission(waiting, [thingOf(FIRST)], raid.id);
    expect(cardOf(waiting, FIRST).toThing?.intent).toEqual({ type: "goTo", phase: "map" });
    expect([cardOf(brought, FIRST).toThing, cardOf(waiting, WITHOUT_A_THING).toThing]).toEqual([null, null]);
  });
});

describe("a camp with no more room", () => {
  const buriedOn = (state: CampaignState, battles: readonly number[]): CampaignState => {
    const [one] = state.warband.fighters;
    return { ...state, warband: { ...state.warband, dead: battles.map((battle) => ({ ...one!, id: `dead-${battle}`, fellIn: { missionId: null, battle } })) } };
  };
  /** As many in the camp as there is room for where it stands, and everything built, so that the next one comes after the next mission. */
  const full = (site: number): CampaignState => {
    const ids = [...here(firstDay), ...plan.newcomers.map(({ improvementId }) => improvementId)].slice(0, plan.sites[site]!.holds);
    return { ...firstDay, home: { levels: Object.fromEntries(ids.map((id) => [id, 1])), growth: { here: ids, site } } };
  };

  it("stands further down the road when the band comes home, and only then", () => {
    expect(afterMission({ ...full(0), home: { ...full(0).home, growth: { here: here(full(0)).slice(0, -1), site: 0 } } }).home.growth?.site).toBe(0);
    expect(afterMission(full(0)).home.growth).toMatchObject({ site: 1 });
    expect(afterMission(full(0)).home.growth?.leftAtGate).toBeUndefined();
  });

  it("leaves those buried by the gate there as it comes to the cemetery, but for whoever fell on the last mission", () => {
    const before = full(plan.sites.length - 2);
    const next = before.warband.battlesPlayed + 1;
    const moved = afterMission(buriedOn(before, [next - 2, next - 1, next]));
    expect(moved.home.growth?.leftAtGate).toEqual([`dead-${next - 2}`, `dead-${next - 1}`]);
    expect(campModel(moved, ctx).place).toEqual({ site: plan.sites.length - 1, hasCamp: true, leftAtGate: 2, hasCemetery: true });
    expect(campModel(buriedOn(before, [1]), ctx).place).toEqual({ site: plan.sites.length - 2, hasCamp: true, leftAtGate: 1, hasCemetery: false });
  });
});

describe("a camp that stands whole", () => {
  const old = { ...firstDay, home: { levels: firstDay.home.levels } };

  it("is that of a game saved before camps grew: all of it may be built, and nobody has to be brought anything", () => {
    expect(new Set(known(old))).toEqual(new Set(ctx.homeRulesFor(MOB).improvements().map(({ id }) => id)));
    expect(raise(old, FIRST).home.levels[FIRST.improvementId]).toBe(1);
    expect(campModel(old, ctx).place).toMatchObject({ site: plan.sites.length - 1, leftAtGate: 0, hasCemetery: true });
    expect(campModel(old, ctx).improvements.some(({ waiting }) => waiting)).toBe(false);
    expect(afterMission(old).home.growth).toBeUndefined();
  });

  it("is that of a warband whose camp doesn't grow", () => {
    const other = ctx.theme.warbandTypes.find(({ id }) => !plan.warbands!.includes(id))!;
    const state = createCampaign(ctx, other.id, READY_BAND);
    expect(state.home.growth).toBeUndefined();
    expect(campModel(state, ctx).place).toBeNull();
    expect(campModel(state, ctx).improvements.length).toBe(ctx.homeRulesFor(other.id).improvements().length);
  });
});

describe("whoever makes the game", () => {
  const SET = "setMilestones";
  const lit = (state: CampaignState) => campModel(state, ctx).improvements.map(({ improvementId }) => `camp ${improvementId}`);

  it("has people turn up and go, things brought and the camp moved on, without a mission", () => {
    const given = run(firstDay, { type: SET, milestoneIds: [...lit(firstDay), `camp ${FIRST.improvementId}`, `camp ${SECOND.improvementId}`, `thing ${thingOf(FIRST)}`, "move 1"] }, ctx);
    expect(cardOf(given, FIRST).waiting?.thing?.isHere).toBe(true);
    expect(cardOf(given, SECOND).waiting?.thing?.isHere).toBe(false);
    expect(given.home.growth?.site).toBe(1);
    const built = raise(given, FIRST);
    const gone = run(built, { type: SET, milestoneIds: lit(firstDay) }, ctx);
    expect(known(gone)).toEqual(known(firstDay));
    expect(gone.home.levels[FIRST.improvementId]).toBeUndefined();
    expect(gone.home.growth?.site).toBe(0);
  });
});

describe("a theme whose camp names a building that is no more", () => {
  it("passes over whoever wants it", () => {
    const theme: Theme = { ...LOOTING_HELL, home: { ...LOOTING_HELL.home, improvements: LOOTING_HELL.home.improvements.filter(({ id }) => id !== plan.newcomers[0]!.improvementId) } };
    const without = context(theme);
    const home = without.growthRulesFor(MOB).firstDay({ levels: {} });
    expect(without.growthRulesFor(MOB).afterMission(home, { fighters: [] }).newcomer).toBe(plan.newcomers[1]!.improvementId);
  });
});
